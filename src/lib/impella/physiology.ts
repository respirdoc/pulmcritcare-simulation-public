import type { ImpellaCase, ImpellaMode, ImpellaState } from "./types";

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

function nInit(caseDef: ImpellaCase, key: string, fallback: number) {
  const x = caseDef.initial[key];
  return typeof x === "number" && !Number.isNaN(x) ? x : fallback;
}

/** Nominal filled flow at a P-level. CP: P2 ≈ 1.6 L, P8 ≈ 3.3 L. P0 is off. */
export function nominalFlow(pLevel: number, mode: ImpellaMode): number {
  const p = clamp(pLevel, 0, 9);
  if (p <= 0) return 0.12;
  if (mode === "5.5") return 0.44 + p * 0.58; // P2 ≈ 1.6, P8 ≈ 5.1, P9 ≈ 5.7
  if (mode === "RP") return 0.5 + p * 0.38; // P2 ≈ 1.3, P8 ≈ 3.5
  // CP / ECMELLA Impella: P2 ≈ 1.6, P8 ≈ 3.3 (≈ 0.42 L per P-level in the mid band)
  return 1.03 + p * 0.283;
}

/** Shut-off head (mmHg) of the axial H–Q curve at this P-level. */
export function shutoffHead(pLevel: number, mode: ImpellaMode): number {
  const p = clamp(pLevel, 0, 9);
  if (p <= 0) return 6;
  if (mode === "RP") return 16 + p * 3.4;
  if (mode === "5.5") return 48 + p * 8.4;
  return 42 + p * 7.6;
}

/**
 * Instantaneous Impella flow from the H–Q pump curve.
 * Q falls as the pressure head ΔP = AoP − LVP (or PA − RA on RP) rises.
 */
export function hqFlow(pLevel: number, mode: ImpellaMode, deltaP: number): number {
  const p = clamp(pLevel, 0, 9);
  if (p <= 0) return 0.1;
  const qNom = nominalFlow(p, mode);
  const dPref = mode === "RP" ? 16 : 58;
  const hMax = shutoffHead(p, mode);
  const slope = qNom / Math.max(14, hMax - dPref * 0.35);
  const q = qNom - slope * (deltaP - dPref);
  return clamp(q, 0.05, qNom * 1.28);
}

export function modeOf(state: ImpellaState, caseDef?: ImpellaCase): ImpellaMode {
  const t = state.text.mode;
  if (t === "5.5" || t === "RP" || t === "ecmella" || t === "CP") return t;
  if (caseDef) return caseDef.mode;
  if (state.flags.ecmella) return "ecmella";
  return "CP";
}

/**
 * Continuous Impella physiology. Flags drive pathology; numbers follow a
 * coupled LV/aorta + H–Q pump-curve equilibrium (ΔP = AoP − LVP).
 */
export function settlePhysiology(
  state: ImpellaState,
  caseDef: ImpellaCase,
  dtSec = 0.5,
): Partial<ImpellaState> {
  const v = { ...state.values };
  const f = { ...state.flags };
  const alarms = new Set(state.alarms);
  const log = [...state.log];
  const mode = modeOf(state, caseDef);

  const pLevel = clamp(Math.round(n(v, "pLevel", 2)), 0, 9);
  const pressors = n(v, "pressors", 0);
  const ino = n(v, "ino", 0);
  let cvp = n(v, "cvp", 10);
  let pcwp = n(v, "pcwp", 16);
  let svr = n(v, "svr", 1200);
  if (f.afterloadHigh) svr = Math.max(svr, 1950);
  if (f.afterloadReduced) svr = Math.min(svr, 1300);

  const empty =
    !!f.emptyLV ||
    (mode !== "RP" && (cvp < 7 || pcwp < 7)) ||
    (mode === "RP" && cvp < 5);
  const highPDry = pLevel >= 7 && (cvp < 7.5 || !!f.emptyLV) && mode !== "RP";
  const suction = pLevel > 0 && (empty || highPDry || !!f.suctionStuck) && !f.volumeOk;

  const prevMap = n(v, "map", 70);
  const prevPcwp = pcwp;
  const paPulseNow = n(v, "paPulse", 18);
  const deltaP =
    mode === "RP" ? Math.max(4, 8 + paPulseNow * 0.45) : Math.max(6, prevMap - prevPcwp);

  let target = hqFlow(pLevel, mode, deltaP);
  const afterloadFac = clamp(1180 / Math.max(svr, 500), 0.42, 1.12);
  target *= afterloadFac;

  if (f.malposition || f.inAorta) target *= 0.58;
  if (f.hemolysis) target *= 0.9;
  if (f.motorFail) target *= 0.18;
  if (mode === "ecmella") {
    const va = n(v, "vaFlow", 4);
    target *= clamp(1 - Math.max(0, va - 3.6) * 0.04, 0.82, 1);
  }

  let flow = target;
  if (suction) {
    const fill = clamp(Math.min(cvp, pcwp) / 9, 0.18, 0.72);
    flow = target * fill * 0.55;
    alarms.add("SUCTION");
  } else {
    alarms.delete("SUCTION");
  }
  if (pLevel <= 0) flow = 0.1;
  flow = approach(n(v, "flow", flow), flow, 0.35 + dtSec * 0.25);
  flow = clamp(flow, 0.05, mode === "5.5" ? 6.4 : 4.4);

  // Placement signal (0–1). Aortic waveform when seated; ventricular if deep;
  // still "aortic-looking" but flattened/both-aortic when pulled into the aorta.
  let place = 0.84;
  if (f.inAorta) place = 0.58;
  else if (f.malposition) place = 0.26;
  if (suction) place *= 0.88;
  if (f.motorFail) place *= 0.7;
  place = approach(n(v, "placementSignal", place), place, 0.62);
  if (f.malposition || f.inAorta) alarms.add("POSITION");
  else alarms.delete("POSITION");

  // Motor current tracks hydraulic load (ΔP) and P-level; suction unloads it.
  const loadHead = mode === "RP" ? Math.max(4, paPulseNow * 0.5) : Math.max(4, prevMap - pcwp);
  let motor = 190 + pLevel * 26 + loadHead * 3.6 + flow * 42;
  if (f.afterloadHigh) motor = Math.max(motor, 760 + pLevel * 8);
  if (f.malposition) motor = 740 + pLevel * 22;
  if (f.inAorta) motor = 430 + pLevel * 10;
  if (suction) motor = 210 + flow * 45;
  if (f.motorFail) motor = 140 + flow * 20;
  if (pLevel <= 0) motor = 90;
  if (n(v, "pfhb", 8) > 30) motor += n(v, "pfhb", 8) * 1.1;
  motor = approach(n(v, "motorCurrent", motor), motor, 0.28);

  // Purge cassette
  let purgeP = n(v, "purgePressure", 460);
  let purgeQ = n(v, "purgeFlow", 14);
  if (f.purgeFail && !f.purgeFixed) {
    purgeP = approach(purgeP, 1120, 0.12 + dtSec * 0.08);
    purgeQ = approach(purgeQ, 3, 0.1);
    alarms.add("PURGE");
    if (state.timeSec >= 9) {
      f.motorFail = true;
      if (!log.some((l) => l.includes("motor seizure"))) {
        log.push("Console: purge left failed — motor current collapsing. Seized motor is next.");
      }
    }
  } else {
    purgeP = approach(purgeP, 440, 0.15);
    purgeQ = approach(purgeQ, 14, 0.12);
    alarms.delete("PURGE");
    if (f.purgeFixed) f.motorFail = false;
  }
  if (f.motorFail) alarms.add("MOTOR");
  else alarms.delete("MOTOR");

  // Hemolysis — shear from suction, malposition, or high P into a stiff afterload.
  let pfhb = n(v, "pfhb", 8);
  const shearing = suction || f.malposition || f.inAorta || (pLevel >= 8 && svr > 1800);
  if (shearing) {
    pfhb += dtSec * 1.5;
    alarms.add("HEMOLYSIS");
  } else {
    pfhb = approach(pfhb, 8, 0.035 * dtSec);
    if (pfhb < 22) alarms.delete("HEMOLYSIS");
    else alarms.add("HEMOLYSIS");
  }
  pfhb = clamp(pfhb, 0, 180);

  // Filling pressures drift with volume actions and pathology.
  if (f.rvFail && !f.rvSupported) {
    cvp = approach(cvp, Math.max(cvp, 18), 0.08);
    pcwp = approach(pcwp, Math.min(pcwp, 10), 0.06);
    f.emptyLV = true;
  }
  if (f.rvSupported) {
    cvp = approach(cvp, 10, 0.12);
    f.emptyLV = false;
  }

  const initPcwp = nInit(caseDef, "pcwp", 16);
  const initCvp = nInit(caseDef, "cvp", 10);
  if (mode === "RP") {
    const rpUnload = Math.max(0, flow - 1.2) * 3.4;
    const cvpEq = clamp(nInit(caseDef, "cvp", 18) + (cvp - initCvp) * 0.15 - rpUnload, 6, 28);
    if (!f.rvFail || f.rvSupported || pLevel >= 5) {
      cvp = approach(cvp, Math.min(cvp, cvpEq), 0.1 + dtSec * 0.04);
    }
  } else if (mode === "ecmella") {
    if (pLevel >= 6 && !suction) {
      f.lvLoaded = false;
      const unload = 14 + Math.max(0, pLevel - 6) * 1.2;
      pcwp = approach(pcwp, unload, 0.12 + dtSec * 0.05);
      v.pp = approach(n(v, "pp", 6), 16, 0.12);
    } else {
      f.lvLoaded = true;
      pcwp = approach(pcwp, Math.max(pcwp, 24), 0.08);
      v.pp = approach(n(v, "pp", 6), 5, 0.1);
    }
  } else if (!suction && !f.rvFail) {
    // Raising P on a filled LV drains LVEDP / PCWP toward a lower equilibrium.
    const drained = Math.max(0, flow - nominalFlow(2, mode)) * 7.6;
    const pcwpEq = clamp(initPcwp + (cvp - initCvp) * 0.55 - drained, 7, 40);
    pcwp = approach(pcwp, pcwpEq, 0.1 + dtSec * 0.05);
  }
  if (f.volumeOk && !f.rvFail) {
    cvp = Math.max(cvp, 9);
    if (mode !== "RP") pcwp = Math.max(pcwp, 10);
  }

  // Native contribution and CPO. CO ≈ pump flow + native (Fincke).
  let native = n(v, "nativeCO", 1.2);
  if (f.weanReady) native = Math.max(native, 3.4);
  if (f.arrhythmia || f.vtStorm) native = Math.min(native, 0.55);
  native += ino * 0.28;
  if (mode === "RP") {
    native = n(v, "nativeCO", 2.4) + ino * 0.3 + (flow > 2.2 ? 0.45 : 0);
  }
  const co = clamp(flow + native, 0.6, 9);
  const svrEff = clamp(svr, 400, 3200);

  let map: number;
  if (mode === "ecmella") {
    const va = n(v, "vaFlow", 4);
    map = 36 + va * 6.4 + flow * 2.2 + pressors * 4 + native * 2;
  } else if (mode === "RP") {
    map = 46 + native * 7.2 + pressors * 6 + (flow > 2 ? 7 : 0) - (cvp > 18 ? 7 : 0);
  } else {
    map = 34 + flow * 7.4 * (svrEff / 1150) + pressors * 5.5 + native * 4.2 + ino * 1.6;
  }
  if (f.motorFail) map -= 8;
  if (f.inAorta) map -= 5;
  if (f.bleeding) {
    v.hb = clamp(n(v, "hb", 10) - dtSec * 0.07, 4.5, 16);
    map -= 7;
    alarms.add("BLEEDING");
  } else {
    alarms.delete("BLEEDING");
  }
  if (f.hit && !f.bivalOn) map -= 3;
  map = clamp(map, 22, 140);

  const cpo = clamp((map * co) / 451, 0.08, 2.8);

  // Arterial pulse pressure: native ejection through an opening AV.
  // High P-level unloads the LV so the valve opens less and PP narrows.
  const avOpen = clamp((native / 2.4) * (1.18 - pLevel / 11.5) * (suction ? 0.45 : 1), 0.06, 1);
  let pp = clamp(6 + native * 10.5 * avOpen, 3.5, 54);
  if (mode === "ecmella" && f.lvLoaded) pp = Math.min(pp, 6);
  if (f.weanReady && pLevel <= 4) pp = Math.max(pp, 22 + native * 2);
  if (f.motorFail) pp *= 0.45;
  if (mode !== "ecmella" || !f.lvLoaded) {
    v.pp = approach(n(v, "pp", pp), pp, 0.22 + dtSec * 0.1);
  }

  // PAPi = PA pulse / RA (Korabathina). RV fail unmasks as PAPi < 1.0.
  let paPulse = n(v, "paPulse", 18);
  if (f.rvFail && !f.rvSupported) paPulse = approach(paPulse, 8, 0.12);
  if (f.rvSupported) paPulse = approach(paPulse, 22, 0.15);
  const papi = clamp(paPulse / Math.max(cvp, 1.2), 0.15, 6);

  // Lactate — metabolic debt when under-supported.
  let lactate = n(v, "lactate", 2);
  const under =
    map < 62 ||
    cpo < 0.6 ||
    (mode !== "RP" && flow < 1.8 && !f.weanReady) ||
    (mode === "RP" && cvp > 18);
  if (under) lactate += dtSec * 0.085;
  else lactate = approach(lactate, 1.3, 0.045 * dtSec);
  if (suction) lactate += dtSec * 0.03;
  lactate = clamp(lactate, 0.5, 18);

  let urine = n(v, "urine", 30);
  urine = approach(urine, map >= 65 && cpo >= 0.65 ? 55 : 8, 0.08);
  urine = clamp(urine, 0, 200);

  let hr = n(v, "hr", 96);
  if (f.arrhythmia || f.vtStorm) hr = approach(hr, 178, 0.35);
  else if (under) hr = approach(hr, 124, 0.08);
  else hr = approach(hr, 88, 0.06);

  if (map < 55) alarms.add("HYPOTENSION");
  else alarms.delete("HYPOTENSION");
  if (f.limbIschemia) alarms.add("LIMB THREAT");
  else alarms.delete("LIMB THREAT");
  if (f.hit && !f.bivalOn) alarms.add("HIT");
  else alarms.delete("HIT");

  v.pLevel = pLevel;
  v.flow = flow;
  v.map = map;
  v.hr = hr;
  v.lactate = lactate;
  v.cvp = clamp(cvp, 0, 32);
  v.pcwp = clamp(pcwp, 2, 42);
  v.svr = clamp(svrEff, 400, 3200);
  v.urine = urine;
  v.papi = papi;
  v.cpo = cpo;
  v.motorCurrent = clamp(motor, 80, 1600);
  v.placementSignal = clamp(place, 0.05, 1);
  v.purgePressure = clamp(purgeP, 40, 1400);
  v.purgeFlow = clamp(purgeQ, 0, 30);
  v.hb = clamp(n(v, "hb", 10), 4, 18);
  v.pfhb = pfhb;
  v.pressors = clamp(pressors, 0, 5);
  v.ino = clamp(ino, 0, 4);
  v.nativeCO = clamp(native, 0.3, 6.5);
  v.paPulse = clamp(paPulse, 2, 50);
  v.vaFlow = n(v, "vaFlow", mode === "ecmella" ? 4 : 0);
  v.pp = clamp(n(v, "pp", pp), 0, 70);
  v.deltaP = clamp(mode === "RP" ? paPulse * 0.5 : v.map - v.pcwp, 0, 140);
  v.avOpen = avOpen;

  const hist = [...(state.history ?? [])];
  const t = state.timeSec + dtSec;
  hist.push({
    t,
    map: v.map,
    flow: v.flow,
    lactate: v.lactate,
    plevel: v.pLevel,
  });
  while (hist.length > 90) hist.shift();

  if (suction && state.tick === 6 && !log.some((l) => l.includes("suction event"))) {
    log.push("Console: suction event — flow collapsed. Do not climb P into an empty ventricle.");
  }
  if ((f.malposition || f.inAorta) && state.tick === 5 && !log.some((l) => l.includes("placement signal"))) {
    log.push("SmartAssist: placement signal is not aortic. Look at the inlet.");
  }

  return {
    values: v,
    flags: f,
    alarms: [...alarms],
    log,
    history: hist,
  };
}

export function instabilityRate(state: ImpellaState): { rate: number; reasons: string[] } {
  const v = state.values;
  const f = state.flags;
  const map = n(v, "map", 70);
  const lac = n(v, "lactate", 2);
  const cpo = n(v, "cpo", 0.8);
  const reasons: string[] = [];
  let rate = 0;

  if (f.weanReady && map >= 62 && lac < 3) return { rate: 0, reasons: [] };

  if (map < 38) {
    rate += 1.7;
    reasons.push("no effective MAP");
  } else if (map < 48) {
    rate += 1.05;
    reasons.push("critical hypotension");
  } else if (map < 55) {
    rate += 0.35;
    reasons.push("hypotension");
  }

  if (lac > 8) rate += 0.45;
  else if (lac > 5) rate += 0.18;

  if (cpo < 0.4) {
    rate += 0.4;
    reasons.push("CPO collapse");
  }
  if (state.alarms.includes("SUCTION") && map < 58) {
    rate += 0.25;
    reasons.push("suction with shock");
  }

  return { rate, reasons };
}

/**
 * Lighter than the ECMO code path: MAP < 48 with a high lactate accumulates
 * PRE-ARREST, then the case fails. No ROSC window.
 */
export function evaluateShock(
  state: ImpellaState,
  caseDef: ImpellaCase,
  dtSec: number,
): Partial<ImpellaState> {
  const alarms = new Set(state.alarms);
  const log = [...state.log];
  let arrested = state.arrested;
  let instabilitySec = state.instabilitySec;
  let arrestReason = state.arrestReason;

  const { rate, reasons } = instabilityRate(state);
  const threshold =
    caseDef.difficulty === "intro" ? 88 : caseDef.difficulty === "intermediate" ? 58 : 40;

  if (!arrested) {
    if (rate > 0.05) instabilitySec += dtSec * rate;
    else instabilitySec = Math.max(0, instabilitySec - dtSec * 1.4);

    if (instabilitySec >= threshold * 0.55) {
      alarms.add("PRE-ARREST");
      if (!log.some((l) => l.includes("pre-arrest"))) {
        log.push("Bedside: mottled, less responsive — this is pre-arrest. Restore MAP and flow.");
      }
    } else {
      alarms.delete("PRE-ARREST");
    }

    if (instabilitySec >= threshold) {
      arrested = true;
      arrestReason = reasons[0] ?? "uncorrected shock";
      alarms.add("PRE-ARREST");
      log.push(`Uncorrected shock — ${arrestReason}.`);
    }
  }

  return {
    alarms: [...alarms],
    log,
    arrested,
    instabilitySec,
    arrestReason,
  };
}

export function clampVitals(values: Record<string, number>) {
  const v = { ...values };
  const box: Record<string, [number, number]> = {
    map: [22, 140],
    hr: [0, 220],
    lactate: [0.5, 20],
    flow: [0, 7],
    pLevel: [0, 9],
    motorCurrent: [80, 1600],
    placementSignal: [0.05, 1],
    purgePressure: [40, 1400],
    purgeFlow: [0, 30],
    cvp: [0, 32],
    pcwp: [2, 42],
    svr: [400, 3200],
    urine: [0, 300],
    hb: [4, 18],
    pfhb: [0, 200],
    papi: [0.1, 8],
    cpo: [0.05, 3],
    pressors: [0, 5],
    ino: [0, 4],
    nativeCO: [0.3, 6.5],
    paPulse: [2, 50],
    vaFlow: [0, 8],
    pp: [0, 70],
    deltaP: [0, 140],
    avOpen: [0, 1],
  };
  for (const [k, [lo, hi]] of Object.entries(box)) {
    if (typeof v[k] === "number") v[k] = clamp(v[k], lo, hi);
  }
  return v;
}
