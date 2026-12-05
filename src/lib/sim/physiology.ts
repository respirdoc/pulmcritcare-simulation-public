import type { ArrestRhythm, SimCase, SimState } from "./types";

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function approach(cur: number, target: number, rate: number) {
  if (Math.abs(target - cur) < 0.02) return target;
  return cur + (target - cur) * clamp(rate, 0, 1);
}

function n(v: Record<string, number>, key: string, fallback: number) {
  const x = v[key];
  return typeof x === "number" && !Number.isNaN(x) ? x : fallback;
}

/** Continuous ECMO physiology. Flags drive pathology; numbers follow. */
export function settlePhysiology(state: SimState, dtSec = 0.5): Partial<SimState> {
  const v = { ...state.values };
  const f = { ...state.flags };
  const alarms = new Set(state.alarms);
  const log = [...state.log];

  const va = !!f.vaMode;
  const pumpDead = !!f.pumpFail && !f.pumpRestored;
  const air = !!f.airAlarm && !f.airCleared;
  const decann = !!f.decannulation && !f.airCleared;

  let rpm = n(v, "rpm", 3000);
  if (pumpDead || decann) rpm = 0;

  // --- Drainage capacity & flow ---
  let drainCap = 2.0 + n(v, "cvp", 10) * 0.24;
  if (f.extraDrainage) drainCap += 0.95;
  if (f.malposition) drainCap -= 1.35;
  if (f.tamponade) drainCap -= 1.1;
  if (f.volumeOk) drainCap += 0.35;
  if (f.avalon) drainCap = clamp(drainCap, 0.4, 5.4);
  if (f.avalon && (f.malposition || f.jetOff)) drainCap -= 0.45;
  drainCap = clamp(drainCap, 0.4, 7.2);

  const targetFlow = pumpDead || air || decann ? 0 : (rpm / 1000) * 1.18;
  let flow = Math.min(targetFlow, drainCap);
  if (air) flow = approach(n(v, "flow", 0.8), 0.15, 0.35);
  if (decann) flow = 0;

  // Chatter / suction
  let pven =
    -10 -
    (rpm / 85) * (13 / Math.max(n(v, "cvp", 10), 2.4));
  if (f.malposition) pven -= 18;
  if (f.tamponade) pven -= 12;
  if (targetFlow > drainCap + 0.2) pven -= 14;
  pven = clamp(pven, -140, 10);
  if (pven < -70 && targetFlow > drainCap) {
    flow *= 0.82;
    v.pfhb = n(v, "pfhb", 10) + dtSec * 1.6;
    alarms.add("CHATTER / SUCTION");
  } else {
    alarms.delete("CHATTER / SUCTION");
    v.pfhb = approach(n(v, "pfhb", 10), 8, 0.04 * dtSec);
  }

  // Recirculation (VV / Avalon)
  let recirc = f.recirculation ? 0.48 : 0.07;
  if (f.avalon) {
    recirc = f.jetOff || f.recirculation ? 0.46 : 0.08;
    if (f.malposition) recirc += 0.12;
    if (f.cannulasChecked && !f.jetOff && !f.malposition) recirc = 0.06;
    // DLC recirc climbs with both achieved flow and excess RPM (Parker 2023)
    recirc += Math.max(0, (flow - 4.15) * 0.35);
    recirc += Math.max(0, (rpm - 3650) / 1400 * 0.28);
  } else if (!va) {
    recirc += Math.max(0, (flow - 3.8) * 0.07);
    if (f.cannulasChecked && !f.recirculation) recirc = 0.05;
  } else {
    recirc = 0;
  }
  recirc = clamp(recirc, 0, 0.85);
  const qeff = flow * (1 - recirc);

  // Hybrid Y-return: one pump, two limbs. Venous limb is low-resistance;
  // a Hoffman / gate clamp on the venous return (gateVen = how OPEN it is)
  // is what sets the split — not RPM.
  const hybrid = !!(f.vavMode || f.vvaMode);
  let qVen = 0;
  let qArt = va || f.vvaMode ? flow : 0;
  if (hybrid) {
    const open = clamp(n(v, "gateVen", 70) / 100, 0, 1);
    const steal = 0.84 * open ** 1.12;
    qVen = flow * steal;
    qArt = Math.max(0, flow - qVen);
    if (qVen > 0.05 && qVen < 1) alarms.add("V-LIMB LOW FLOW");
    else alarms.delete("V-LIMB LOW FLOW");
    if (qArt > 0.05 && qArt < 1) alarms.add("A-LIMB LOW FLOW");
    else alarms.delete("A-LIMB LOW FLOW");
    if (qVen < 0.45) alarms.add("V-LIMB STASIS");
    else alarms.delete("V-LIMB STASIS");
    if (qArt < 0.45) alarms.add("A-LIMB STASIS");
    else alarms.delete("A-LIMB STASIS");
  } else {
    alarms.delete("V-LIMB LOW FLOW");
    alarms.delete("A-LIMB LOW FLOW");
    alarms.delete("V-LIMB STASIS");
    alarms.delete("A-LIMB STASIS");
  }

  // Membrane
  let oxyEff = f.oxyFail ? 0.32 : 0.97;
  let deltaP = f.oxyFail ? 42 + n(v, "deltaP", 42) * 0.02 : 10 + flow * 1.4;
  if (f.oxyFail) {
    deltaP = approach(n(v, "deltaP", 50), 70, 0.08 * dtSec);
    oxyEff = clamp(0.38 - (deltaP - 40) * 0.004, 0.12, 0.5);
    alarms.add("ΔP HIGH");
  } else {
    alarms.delete("ΔP HIGH");
  }
  if (f.thrombosis) deltaP += 8;

  const fdo2 = clamp(n(v, "fdo2", 0.8), 0.21, 1);
  const postMemSat = clamp(48 + 50 * oxyEff * (0.22 + 0.78 * fdo2), 40, 100);

  // Native lung + VO2
  const lung = f.lungsImproved ? 0.58 : f.lungFail ? 0.14 : 0.3;
  let nativeSat = 68 + 28 * lung;
  if (f.vo2Reduced) nativeSat += 4;
  if (f.sepsis) nativeSat -= 4;
  const hb = n(v, "hb", 10);
  if (hb < 8) nativeSat -= 4;

  const nativeCO = n(v, "nativeCO", va ? 2.4 : 5.1);
  const mix = clamp(qeff / Math.max(nativeCO, 1.4), 0, 1);

  let spo2 = nativeSat * (1 - mix) + postMemSat * mix;
  if (f.recirculation) spo2 -= 7;
  if (recirc > 0.2 && !va) spo2 -= (recirc - 0.2) * 22;
  if (f.oxyFail) spo2 -= 4;
  spo2 = clamp(spo2, 40, 100);
  // Recovered / wean-ready lungs: do not let low FdO₂ mix crush a patient
  // who is already living off native gas exchange.
  if (f.weanReady && !f.oxyFail) {
    spo2 = clamp(Math.max(spo2, 92), 88, 100);
  }

  let spo2Upper = spo2;
  if ((va || hybrid) && (f.northSouth || hybrid)) {
    const upperMix = hybrid ? clamp(qVen / Math.max(nativeCO, 1.4), 0, 1) : 0;
    if (f.northSouth && !hybrid) {
      spo2Upper = clamp(nativeSat - 6 + (f.lungsImproved ? 14 : 0), 50, 99);
      spo2 = clamp((spo2 + postMemSat) / 2 + 2, 70, 100);
      alarms.add("DIFFERENTIAL SAT");
    } else if (hybrid) {
      // Oxygenated RA return mixes into native CO (head / coronaries).
      spo2Upper = clamp(nativeSat * (1 - upperMix) + postMemSat * upperMix, 50, 99);
      if (qVen >= 1) {
        spo2Upper = clamp(spo2Upper + Math.min(5, (qVen - 0.85) * 3.4), 50, 99);
      }
      if (f.vvaMode) {
        spo2 = clamp(nativeSat * (1 - mix) + postMemSat * mix, 40, 100);
      } else {
        spo2 = clamp((spo2 + postMemSat) / 2 + 2, 70, 100);
      }
      if (spo2Upper < 88 && nativeSat < 86) alarms.add("DIFFERENTIAL SAT");
      else alarms.delete("DIFFERENTIAL SAT");
      if (qVen >= 1.0 && spo2Upper >= 86) f.northSouth = false;
    }
  } else {
    alarms.delete("DIFFERENTIAL SAT");
  }

  // Pre-oxy SvO2
  let svo2 = clamp(52 + mix * 12 - (f.vo2Reduced ? 0 : 4), 30, 96);
  if (f.recirculation || (f.avalon && recirc > 0.22)) svo2 = clamp(78 + recirc * 20, 70, 97);

  // CO2 / pH
  const sweep = clamp(n(v, "sweep", 4), 0, 16);
  const co2Prod = f.sepsis || !f.vo2Reduced ? 1.15 : 0.85;
  const nativeVent = f.weanReady ? 4.2 : f.lungsImproved ? 1.6 : 0;
  const targetPaco2 = clamp((38 * (co2Prod * 5.2)) / (sweep + nativeVent + 1.4), 18, 110);
  const paco2 = approach(n(v, "paco2", 45), targetPaco2, 0.22 + dtSec * 0.15);
  const ph = clamp(7.4 - 0.0082 * (paco2 - 40) - (n(v, "lactate", 2) - 1.5) * 0.012, 6.85, 7.58);

  // Hemodynamics
  const svr = n(v, "svr", va ? 1100 : 900) + n(v, "pressors", 0) * 180;
  let map: number;
  let pp = n(v, "pp", va ? 16 : 40);
  if (va || hybrid) {
    const artFlow = hybrid ? qArt : flow;
    const support = artFlow * 8.2 + n(v, "pressors", 0) * 6;
    const native = nativeCO * 6 + n(v, "ino", 0) * 3;
    map = 38 + support * (svr / 1200) + native * 0.35;
    if (hybrid && qVen > 2.4) {
      v.cvp = approach(n(v, "cvp", 12), 16, 0.08);
      if (f.rvFail) map -= 4;
    }
    if (f.lvDistend && !f.lvUnloaded) {
      pp = approach(pp, 5, 0.12);
      map += 4;
      v.cvp = approach(n(v, "cvp", 16), 20, 0.08);
    } else if (f.lvUnloaded) {
      pp = approach(pp, 18, 0.15);
    }
    if (f.limbIschemia) alarms.add("LIMB THREAT");
    else alarms.delete("LIMB THREAT");
  } else {
    map = 62 + n(v, "pressors", 0) * 7 + (n(v, "cvp", 10) - 8) * 0.6;
    if (f.rvFail) {
      const co = n(v, "nativeCO", 5);
      map -= co < 2.4 ? 24 : 6;
      pp = approach(pp, co < 2.4 ? 10 : 28, 0.12);
    } else {
      pp = approach(pp, 38, 0.1);
    }
  }
  if (f.bleeding) {
    v.hb = clamp(hb - dtSec * 0.08, 4.5, 16);
    map -= 6;
    alarms.add("BLEEDING");
  } else {
    alarms.delete("BLEEDING");
  }
  if (f.sepsis) map -= 8;
  if (air || pumpDead || decann) map = approach(n(v, "map", 50), 28, 0.25);

  map = clamp(map, 18, 145);
  pp = clamp(pp, 0, 70);

  // Lactate — metabolic debt
  let lactate = n(v, "lactate", 2);
  const artForDebt = hybrid ? qArt : flow;
  const underperfused = map < 58 || ((va || hybrid) && artForDebt < 2.2) || spo2 < 82;
  if (underperfused) lactate += dtSec * 0.09;
  else lactate = approach(lactate, 1.4, 0.04 * dtSec);
  if (f.lvDistend && !f.lvUnloaded) lactate += dtSec * 0.05;
  lactate = clamp(lactate, 0.6, 18);

  // Alarms
  if (air) alarms.add("AIR DETECT");
  else alarms.delete("AIR DETECT");
  if (pumpDead) alarms.add("PUMP FAIL");
  else alarms.delete("PUMP FAIL");
  if (spo2 < 85) alarms.add("DESAT");
  else alarms.delete("DESAT");
  if (map < 55) alarms.add("HYPOTENSION");
  else alarms.delete("HYPOTENSION");

  v.rpm = rpm;
  v.flow = clamp(flow, 0, 8);
  v.qArt = clamp(qArt, 0, 8);
  v.qVen = clamp(qVen, 0, 8);
  v.gateVen = clamp(n(v, "gateVen", hybrid ? 70 : 0), 0, 100);
  v.recircPct = recirc * 100;
  v.pven = pven;
  v.deltaP = clamp(deltaP, 4, 90);
  // Display pressures for the pump face: inlet, oxygenator, outlet, arterial temperature.
  if (pumpDead || air || decann || flow < 0.15) {
    v.part = approach(n(v, "part", 4), 2, 0.4);
    v.pint = approach(n(v, "pint", 4), 3, 0.4);
    v.tart = approach(n(v, "tart", 36.5), 24.2, 0.03 * Math.max(dtSec, 0.2));
  } else {
    v.part = clamp(28 + flow * 26 + (f.oxyFail ? 35 : 0), 8, 280);
    v.pint = clamp(v.part - v.deltaP * 0.35, -10, 260);
    v.tart = approach(n(v, "tart", 36.5), 36.6, 0.35);
  }
  v.pao2 = clamp(38 + (spo2 - 70) * 3.2 + flow * 18 * fdo2, 32, 420);
  v.hco3 = clamp(0.03 * paco2 * 10 ** (ph - 6.1), 6, 40);
  v.fdo2 = fdo2;
  v.sweep = sweep;
  v.spo2 = spo2;
  v.spo2Upper = spo2Upper;
  v.svo2 = svo2;
  v.map = map;
  v.pp = pp;
  v.paco2 = paco2;
  v.ph = ph;
  v.lactate = lactate;
  v.hb = clamp(n(v, "hb", 10), 4, 18);
  v.act = clamp(n(v, "act", 180), 80, 400);
  if (!v.hr) v.hr = 96;
  if (underperfused) v.hr = approach(v.hr, 128, 0.08);
  else v.hr = approach(v.hr, va ? 88 : 98, 0.06);

  const hist = [...(state.history ?? [])];
  const t = state.timeSec + dtSec;
  hist.push({
    t,
    spo2: v.spo2,
    map: v.map,
    flow: v.flow,
    lactate: v.lactate,
  });
  while (hist.length > 90) hist.shift();

  if (f.limbIschemia && state.tick === 8 && !log.some((l) => l.includes("foot cooler"))) {
    log.push("Bedside: cannulated foot cooler, Doppler weak.");
  }

  return {
    values: v,
    flags: f,
    alarms: [...alarms],
    log,
    recircFrac: recirc,
    history: hist,
  };
}

export function instabilityRate(state: SimState): { rate: number; reasons: string[] } {
  const v = state.values;
  const f = state.flags;
  const spo2 = n(v, "spo2", 90);
  const map = n(v, "map", 70);
  const ph = n(v, "ph", 7.35);
  if (f.weanReady && spo2 >= 88 && map >= 60 && ph >= 7.25) {
    return { rate: 0, reasons: [] };
  }
  const lac = n(v, "lactate", 2);
  const flow = n(v, "flow", 3);
  const qArt = n(v, "qArt", flow);
  const reasons: string[] = [];
  let rate = 0;

  const air = !!f.airAlarm && !f.airCleared;
  const pumpDead = !!f.pumpFail && !f.pumpRestored;
  const decann = !!f.decannulation && !f.airCleared;
  const hybrid = !!(f.vavMode || f.vvaMode);

  if (decann) {
    rate += 2.6;
    reasons.push("decannulation");
  }
  if (air) {
    rate += 2.1;
    reasons.push("air in the circuit");
  }
  if (pumpDead) {
    rate += 2.3;
    reasons.push("loss of pump output");
  }

  if (spo2 < 70) {
    rate += 1.9;
    reasons.push("profound hypoxemia");
  } else if (spo2 < 78) {
    rate += 1.2;
    reasons.push("severe hypoxemia");
  } else if (spo2 < 84) {
    rate += 0.62;
    reasons.push("uncorrected hypoxemia");
  }

  if (map < 38) {
    rate += 2.1;
    reasons.push("no effective MAP");
  } else if (map < 48) {
    rate += 1.3;
    reasons.push("critical hypotension");
  } else if (map < 56) {
    rate += 0.5;
    reasons.push("hypotension");
  }

  if (ph < 7.05) {
    rate += 1.5;
    reasons.push("extreme acidosis");
  } else if (ph < 7.15) {
    rate += 0.85;
    reasons.push("severe acidosis");
  } else if (ph < 7.22) {
    rate += 0.38;
    reasons.push("acidosis");
  }

  if (lac > 8) rate += 0.55;
  else if (lac > 5) rate += 0.22;

  if (f.lvDistend && !f.lvUnloaded) {
    rate += 0.42;
    reasons.push("LV distension");
  }
  if (f.vaMode && (hybrid ? qArt : flow) < 1.2 && !air && !pumpDead && !decann) {
    rate += 0.75;
    reasons.push("inadequate VA flow");
  }
  if (hybrid && qArt < 1.4 && !air && !pumpDead && !decann) {
    rate += 0.55;
    reasons.push("arterial-limb steal");
  }

  return { rate, reasons };
}

export function codeThreshold(caseDef: SimCase, state: SimState): number {
  const f = state.flags;
  const emergency =
    (!!f.airAlarm && !f.airCleared) ||
    (!!f.pumpFail && !f.pumpRestored) ||
    (!!f.decannulation && !f.airCleared);
  const base =
    caseDef.difficulty === "intro" ? 155 : caseDef.difficulty === "intermediate" ? 100 : 72;
  return emergency ? Math.min(base, 68) : base;
}

/**
 * Accumulates perfusion debt. Uncorrected shock / hypoxemia / circuit death
 * progresses PRE-ARREST → CODE. A short ROSC window remains if the cause is fixed.
 */
export function evaluateArrest(
  state: SimState,
  caseDef: SimCase,
  dtSec: number,
): Partial<SimState> {
  const v = { ...state.values };
  const f = { ...state.flags };
  const alarms = new Set(state.alarms);
  const log = [...state.log];

  let arrested = state.arrested;
  let instabilitySec = state.instabilitySec;
  let arrestForSec = state.arrestForSec;
  let arrestRhythm: ArrestRhythm = state.arrestRhythm;
  let arrestReason = state.arrestReason;

  if (f.cprOn && state.timeSec > (v.cprUntil ?? 0)) {
    f.cprOn = false;
  }

  const { rate, reasons } = instabilityRate(state);
  const threshold = codeThreshold(caseDef, state);

  if (!arrested) {
    if (rate > 0.05) instabilitySec += dtSec * rate;
    else instabilitySec = Math.max(0, instabilitySec - dtSec * 1.5);

    if (instabilitySec >= threshold * 0.52) {
      alarms.add("PRE-ARREST");
      if (!log.some((l) => l.includes("pre-arrest"))) {
        log.push(
          "Bedside: mottled, less responsive, bradying — this is pre-arrest. Fix perfusion now.",
        );
      }
    } else {
      alarms.delete("PRE-ARREST");
    }

    if (instabilitySec >= threshold) {
      arrested = true;
      arrestForSec = 0;
      arrestReason = reasons[0] ?? "uncorrected shock";
      if (f.lvDistend && !f.lvUnloaded) arrestRhythm = "vf";
      else if (n(v, "spo2", 90) < 68 && n(v, "ph", 7.3) < 7.08) arrestRhythm = "asystole";
      else arrestRhythm = "pea";
      alarms.add("CODE BLUE");
      alarms.delete("PRE-ARREST");
      log.push(`CODE BLUE — ${arrestRhythm.toUpperCase()} from ${arrestReason}.`);
    }
  } else {
    arrestForSec += dtSec;
    alarms.add("CODE BLUE");

    const air = !!f.airAlarm && !f.airCleared;
    const pumpDead = !!f.pumpFail && !f.pumpRestored;
    const decann = !!f.decannulation && !f.airCleared;
    const va = !!f.vaMode;
    const hybrid = !!(f.vavMode || f.vvaMode);
    const flow = n(v, "flow", 0);
    const artFlow = hybrid ? n(v, "qArt", 0) : flow;
    const spo2 = n(v, "spo2", 50);
    const map = n(v, "map", 20);
    const ph = n(v, "ph", 7.1);

    const causeFixed =
      !air &&
      !pumpDead &&
      !decann &&
      !(arrestRhythm === "vf" && f.lvDistend && !f.lvUnloaded);
    const perfusionOk = va
      ? artFlow >= 2.3 && map >= 52
      : spo2 >= 85 && map >= 56 && ph >= 7.16;
    const support = (va && artFlow >= 2.3) || !!f.cprOn || !!f.epiSinceArrest;

    if (causeFixed && perfusionOk && support) {
      arrested = false;
      arrestForSec = 0;
      arrestRhythm = "sinus";
      arrestReason = "";
      instabilitySec = threshold * 0.22;
      f.epiSinceArrest = false;
      alarms.delete("CODE BLUE");
      log.push("ROSC — pulse returning. Keep treating the cause or they will rearrest.");
    } else if (f.cprOn) {
      v.map = approach(n(state.values, "map", 20), 36, 0.35);
      v.pp = 4;
      v.hr = arrestRhythm === "vf" ? 178 : 42;
    } else if (arrestRhythm === "vf") {
      v.hr = 186;
      v.map = approach(n(v, "map", 70), 18, 0.4);
      v.pp = 0;
      v.spo2 = approach(n(v, "spo2", 80), 52, 0.2);
    } else if (arrestRhythm === "asystole") {
      v.hr = 0;
      v.map = approach(n(v, "map", 70), 14, 0.4);
      v.pp = 0;
      v.spo2 = approach(n(v, "spo2", 80), 40, 0.15);
    } else {
      v.hr = arrestForSec > 14 ? 0 : approach(n(v, "hr", 90), 32, 0.25);
      v.map = approach(n(v, "map", 70), 20, 0.4);
      v.pp = 0;
      v.spo2 = approach(n(v, "spo2", 80), 48, 0.18);
    }
    if (arrested) v.lactate = Math.min(18, n(v, "lactate", 4) + dtSec * 0.18);
  }

  return {
    values: v,
    flags: f,
    alarms: [...alarms],
    log,
    arrested,
    instabilitySec,
    arrestForSec,
    arrestRhythm,
    arrestReason,
  };
}

export function clampVitals(values: Record<string, number>) {
  const v = { ...values };
  const box: Record<string, [number, number]> = {
    spo2: [40, 100],
    spo2Upper: [40, 100],
    svo2: [20, 100],
    map: [18, 145],
    ph: [6.8, 7.6],
    paco2: [15, 120],
    lactate: [0.5, 20],
    rpm: [0, 5000],
    flow: [0, 8],
    qArt: [0, 8],
    qVen: [0, 8],
    gateVen: [0, 100],
    recircPct: [0, 85],
    fdo2: [0.21, 1],
    sweep: [0, 16],
    pven: [-140, 20],
    deltaP: [0, 90],
    hb: [4, 18],
    pfhb: [0, 200],
    act: [80, 420],
    cvp: [0, 32],
    pp: [0, 80],
    pressors: [0, 5],
    ino: [0, 4],
    hr: [0, 220],
  };
  for (const [k, [lo, hi]] of Object.entries(box)) {
    if (typeof v[k] === "number") v[k] = clamp(v[k], lo, hi);
  }
  return v;
}
