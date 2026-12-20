import type { VentCase, VentMode, VentState } from "./types";
import { modeOf } from "./waves";

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function approach(cur: number, target: number, rate: number) {
  if (Math.abs(target - cur) < 0.04) return target;
  return cur + (target - cur) * clamp(rate, 0, 1);
}

function n(v: Record<string, number>, key: string, fallback: number) {
  const x = v[key];
  return typeof x === "number" && !Number.isNaN(x) ? x : fallback;
}

function satFromPao2(pao2: number) {
  // Simplified Hill / oxyhemoglobin.
  const p = Math.max(10, pao2);
  const s = 100 / (1 + Math.pow(23400 / (p * p * p + 150 * p), 0.835));
  return clamp(s, 40, 100);
}

function phFromCo2(paco2: number, hco3: number) {
  const p = 6.1 + Math.log10(Math.max(4, hco3) / (0.0301 * Math.max(8, paco2)));
  return clamp(p, 6.7, 7.7);
}

/**
 * Continuous ventilator + patient physiology. Flags drive pathology; numbers follow.
 */
export function settlePhysiology(
  state: VentState,
  _caseDef: VentCase,
  dtSec = 0.5,
): Partial<VentState> {
  const v = { ...state.values };
  const f = { ...state.flags };
  const alarms = new Set(state.alarms);
  const log = [...state.log];
  const mode: VentMode = modeOf(state);

  const pbw = n(v, "pbw", 70);
  const vtSet = clamp(n(v, "vt", 6 * pbw), 180, 900);
  const rr = clamp(n(v, "rr", 16), 4, 40);
  const fio2 = clamp(n(v, "fio2", 0.5), 0.21, 1);
  const peep = clamp(n(v, "peep", 5), 0, 24);
  let flowLpm = clamp(n(v, "flowLpm", 60), 20, 120);
  const ti = clamp(n(v, "ti", 0.9), 0.4, 2.2);
  const pc = clamp(n(v, "pc", 15), 5, 40);
  const ps = clamp(n(v, "ps", 8), 0, 25);
  const trigger = clamp(n(v, "trigger", 2), 0.5, 8);
  let hco3 = n(v, "hco3", 24);
  const pressors = n(v, "pressors", 0);

  // ---- mechanics ----
  let crs = n(v, "crs", 48); // mL/cmH2O
  let raw = n(v, "raw", 10); // cmH2O/L/s
  if (f.ards && !f.recruited) crs = Math.min(crs, 22);
  if (f.recruited) crs = Math.max(crs, 32);
  if (f.acs && !f.decompressed) crs = Math.min(crs, 18);
  if (f.decompressed) crs = Math.max(crs, 36);
  if (f.pneumo && !f.chestTube) crs = Math.min(crs, 16);
  if (f.chestTube && f.pneumo) crs = Math.max(crs, 34);
  if (f.edema) crs = Math.min(crs, 24);
  if (f.secretions && !f.suctioned) raw = Math.max(raw, 22);
  if (f.suctioned) raw = Math.min(raw, 12);
  if (f.bronchospasm && !f.bronchodilated) raw = Math.max(raw, 24);
  if (f.bronchodilated) raw = Math.min(raw, 12);
  if (f.kinkedEtt && !f.ettFixed) raw = Math.max(raw, 30);
  if (f.ettFixed) raw = Math.min(raw, 12);
  if (f.mh && !f.dantrolene) {
    crs = Math.min(crs, 22);
    raw = Math.max(raw, 16);
  }
  if (f.dantrolene) {
    crs = Math.max(crs, 36);
    raw = Math.min(raw, 12);
  }

  const T = 60 / Math.max(6, rr);
  let te = Math.max(0.3, T - ti);
  if (mode === "PSV") te = T * 0.65;

  // Auto-PEEP from obstruction + short Te
  let autoPeep = 0;
  const obstructed = (f.bronchospasm && !f.bronchodilated) || f.copd || raw > 18;
  if (obstructed) {
    autoPeep = clamp((raw - 10) * 0.45 + Math.max(0, 1.4 - te) * 10, 0, 22);
  }
  if (f.autoPeep) autoPeep = Math.max(autoPeep, 8);
  if (rr >= 22 && obstructed) autoPeep += (rr - 20) * 0.55;
  if (f.disconnected) autoPeep = 0;
  autoPeep = approach(n(v, "autoPeep", autoPeep), autoPeep, 0.28 + dtSec * 0.15);

  // Leak
  let leakFrac = 0;
  if ((f.leak || f.circuitLeak) && !f.cuffFixed && !f.circuitFixed) leakFrac = 0.35;
  if (f.bpf && !f.chestTube) leakFrac = Math.max(leakFrac, 0.55);
  if (peep > 14 && f.bpf && !f.chestTube) leakFrac = Math.min(0.8, leakFrac + 0.1);
  leakFrac = approach(n(v, "leakFrac", leakFrac), leakFrac, 0.35);

  // Delivered / exhaled VT
  let vtDel = vtSet;
  if (mode === "PC") {
    const distending = Math.max(2, pc - autoPeep * 0.5);
    vtDel = distending * crs;
  } else if (mode === "PSV") {
    const distending = Math.max(2, ps + 5 - autoPeep * 0.4);
    vtDel = distending * crs * 0.85;
  }
  if (f.flowStarve) vtDel *= 0.88;
  const vtExhaled = vtDel * (1 - leakFrac);
  const vtKg = vtExhaled / Math.max(40, pbw);

  // PIP / Pplat
  // Servo-U volume control has no flow knob. Delivered flow follows VT and Ti.
  if (mode === "VC" || mode === "SIMV") {
    flowLpm = clamp((vtSet * 0.06) / Math.max(0.4, ti), 20, 120);
  }
  const flowLs = flowLpm / 60;
  let pip: number;
  let pplat: number;
  if (mode === "VC" || mode === "SIMV") {
    pplat = peep + autoPeep + vtDel / Math.max(8, crs);
    pip = pplat + flowLs * raw;
  } else {
    pip = peep + (mode === "PSV" ? ps + 5 : pc);
    pplat = pip - (raw > 16 ? 3 : 1);
  }
  if (f.pneumo && !f.chestTube) {
    pip += 10;
    pplat += 10;
  }
  f.overdistend = !f.mh && (vtKg > 8.5 || pplat - peep > 18);
  const mechRate = f.decompressed || f.chestTube || f.suctioned || f.bronchodilated ? 0.85 : 0.55;
  pip = approach(n(v, "pip", pip), pip, mechRate);
  pplat = approach(n(v, "pplat", pplat), pplat, mechRate);
  const drivingP = Math.max(0, pplat - peep - autoPeep * 0.25);

  // Asynchrony flags that persist until treated
  if (f.flowStarve && (flowLpm >= 68 || mode === "PC")) f.flowStarve = false;
  if (f.doubleTrigger && (ti >= 0.95 || f.paralyzed || mode === "PC")) f.doubleTrigger = false;
  if (f.autoTrigger && (f.circuitDrained || trigger >= 4 || f.cuffFixed)) f.autoTrigger = false;
  if (f.missedTrigger && (autoPeep < 4 || peep >= autoPeep - 1 || f.paralyzed)) f.missedTrigger = false;
  if (f.reverseTrigger && (f.paralyzed || n(v, "sedation", 0) >= 2)) f.reverseTrigger = false;

  let totalRr = rr;
  if (f.doubleTrigger) totalRr = rr * 1.45;
  if (f.autoTrigger) totalRr = rr + 10;
  if (f.reverseTrigger) totalRr = rr * 1.2;
  if (mode === "PSV") totalRr = rr + (f.paralyzed ? -rr + 0 : 4);
  if (f.paralyzed && mode === "PSV") totalRr = 0;

  const ve = (vtExhaled * Math.max(totalRr, 0)) / 1000;

  // ---- gas exchange ----
  let shunt = 0.08;
  if (f.ards && !f.recruited) shunt += 0.28;
  if (f.recruited) shunt += 0.12;
  if (f.pneumo && !f.chestTube) shunt += 0.22;
  if (f.edema) shunt += 0.16;
  if (f.acs && !f.decompressed) shunt += 0.12;
  if (peep >= 10 && (f.ards || f.edema)) shunt -= 0.06;
  if (peep >= 14 && f.ards) shunt -= 0.04;
  if (f.prone) shunt -= 0.08;
  shunt = clamp(shunt, 0.05, 0.55);

  const peepHelp = f.rvFail && !f.rvSupported ? -peep * 1.1 : peep * 2.2;
  let pao2 = fio2 * 450 * (1 - shunt) + peepHelp - autoPeep * 3 - leakFrac * 40;
  if (f.disconnected) pao2 = 45;
  pao2 = clamp(approach(n(v, "pao2", pao2), pao2, 0.22), 28, 480);
  const spo2 = approach(n(v, "spo2", satFromPao2(pao2)), satFromPao2(pao2), 0.28);

  let dead = 0.3 + autoPeep * 0.012 + (f.pe && !f.anticoagulated ? 0.25 : 0);
  if (f.acs && !f.decompressed) dead += 0.08;
  const va = Math.max(0.4, ve * (1 - dead));
  let vco2 = 4.2;
  if (f.mh && !f.dantrolene) vco2 = 11.5;
  else if (f.dantrolene) vco2 = 5.2;
  let paco2 = clamp(40 * (vco2 / va), 18, 130);
  if (f.disconnected) paco2 = Math.min(130, paco2 + 8);
  if (f.copd) paco2 = Math.max(paco2, 48);
  paco2 = approach(n(v, "paco2", paco2), paco2, 0.22);
  if (f.mh && !f.dantrolene) hco3 = approach(hco3, 16, 0.05 + dtSec * 0.03);
  else if (f.dantrolene) hco3 = approach(hco3, 22, 0.06);
  const ph = phFromCo2(paco2, hco3);
  const etco2 = clamp(paco2 * (f.mh ? 0.92 : 1 - dead * 0.5), 10, 110);

  // ---- hemodynamics ----
  let map = n(v, "map", 72);
  let targetMap = 78 + pressors * 7;
  if (autoPeep > 8) targetMap -= (autoPeep - 8) * 2.4;
  if (f.acs && !f.decompressed) targetMap -= 16;
  if (f.pneumo && !f.chestTube) targetMap -= 22;
  if (f.rvFail && peep >= 12 && !f.rvSupported) targetMap -= (peep - 8) * 2;
  if (f.disconnected && autoPeep > 6) targetMap += 10; // dumping auto-PEEP restores venous return
  map = approach(map, targetMap, 0.16 + dtSec * 0.08);
  map = clamp(map, 28, 130);

  let hr = n(v, "hr", 96);
  if (f.mh && !f.dantrolene) hr = approach(hr, 148, 0.18);
  else if (map < 60 || spo2 < 88) hr = approach(hr, 128, 0.12);
  else hr = approach(hr, 88, 0.08);
  if (f.tensionPtx && !f.chestTube) hr = approach(hr, 138, 0.2);

  let lactate = n(v, "lactate", 1.6);
  const under = map < 60 || spo2 < 86 || ph < 7.15;
  if (f.mh && !f.dantrolene) lactate += dtSec * 0.12;
  else if (under) lactate += dtSec * 0.07;
  else lactate = approach(lactate, 1.2, 0.04 * dtSec);
  lactate = clamp(lactate, 0.5, 16);

  let temp = n(v, "temp", 37);
  if (f.mh && !f.dantrolene) temp = approach(temp, 42.2, 0.06 + dtSec * 0.03);
  else if (f.cooled || f.dantrolene) temp = approach(temp, 37.2, 0.12 + dtSec * 0.06);
  temp = clamp(temp, 34, 43);

  let k = n(v, "k", 4.1);
  if (f.mh && !f.kTreated && !f.dantrolene) k = approach(k, 7.4, 0.08 + dtSec * 0.04);
  else if (f.kTreated || f.dantrolene) k = approach(k, 4.2, 0.16);
  k = clamp(k, 2.4, 9);

  let urine = n(v, "urine", 40);
  let urineT = map >= 65 ? 50 : 8;
  if (f.acs && !f.decompressed) urineT = 4;
  urine = approach(urine, urineT, 0.08);

  let iap = n(v, "iap", 8);
  if (f.acs && !f.decompressed) iap = approach(iap, Math.max(iap, 26), 0.12);
  if (f.decompressed) iap = approach(iap, 10, 0.2);
  if (f.paralyzed && f.acs && !f.decompressed) iap = approach(iap, iap - 2, 0.08);

  let cvp = n(v, "cvp", 10);
  if (autoPeep > 6) cvp = approach(cvp, 8 + autoPeep * 0.7, 0.1);
  if (f.acs && !f.decompressed) cvp = approach(cvp, 18, 0.1);
  if (f.rvFail) cvp = approach(cvp, 16, 0.08);

  // ---- alarms ----
  const setAlarm = (name: string, on: boolean) => {
    if (on) alarms.add(name);
    else alarms.delete(name);
  };
  setAlarm("HIGH PRESSURE", pip >= 40);
  setAlarm("LOW VT", vtExhaled < 220 || leakFrac > 0.25);
  setAlarm("DESAT", spo2 < 90);
  setAlarm("AUTO-PEEP", autoPeep >= 6);
  setAlarm("HYPOTENSION", map < 60);
  setAlarm("HIGH RR", totalRr >= 30);
  setAlarm("APNEA", mode === "PSV" && f.paralyzed);
  setAlarm("LEAK", leakFrac >= 0.25);
  if (f.tensionPtx && !f.chestTube) alarms.add("TENSION");
  else alarms.delete("TENSION");
  if (f.acs && !f.decompressed && iap >= 20) alarms.add("IAH");
  else alarms.delete("IAH");
  setAlarm("HYPERCAPNIA", paco2 >= 60);
  setAlarm("HYPERTHERMIA", temp >= 38.8);
  if (f.mh && !f.dantrolene) alarms.add("MH");
  else alarms.delete("MH");

  if (pip >= 40 && state.tick === 4 && !log.some((l) => l.includes("HIGH PRESSURE"))) {
    log.push("HIGH PRESSURE alarm. Split PIP vs Pplat before you bag harder.");
  }
  if (autoPeep >= 8 && state.tick === 5 && !log.some((l) => l.includes("expiratory flow"))) {
    log.push("Expiratory flow is not returning to zero. That is auto-PEEP.");
  }
  if (f.mh && !f.dantrolene && state.tick === 3 && !log.some((l) => l.includes("EtCO₂"))) {
    log.push("EtCO₂ is climbing faster than VE can catch. This is CO₂ production, not dead space.");
  }

  const ieDen = Math.max(0.3, T - ti);
  const ie = `1:${(ieDen / ti).toFixed(1)}`;

  v.vt = vtSet;
  v.rr = rr;
  v.fio2 = fio2;
  v.peep = peep;
  v.flowLpm = flowLpm;
  v.ti = ti;
  v.pc = pc;
  v.ps = ps;
  v.trigger = trigger;
  v.pip = pip;
  v.pplat = pplat;
  v.drivingP = drivingP;
  v.autoPeep = autoPeep;
  v.vtExhaled = vtExhaled;
  v.vtKg = vtKg;
  v.totalRr = totalRr;
  v.ve = ve;
  v.crs = crs;
  v.raw = raw;
  v.leakFrac = leakFrac;
  v.spo2 = spo2;
  v.pao2 = pao2;
  v.paco2 = paco2;
  v.ph = ph;
  v.etco2 = etco2;
  v.map = map;
  v.hr = hr;
  v.lactate = lactate;
  v.urine = urine;
  v.iap = iap;
  v.cvp = clamp(cvp, 0, 32);
  v.pbw = pbw;
  v.pressors = clamp(pressors, 0, 5);
  v.hco3 = hco3;
  v.temp = temp;
  v.k = k;
  v.sedation = clamp(n(v, "sedation", 1), 0, 4);
  v.ieNum = ti / ieDen;

  const hist = [...(state.history ?? [])];
  const t = state.timeSec + dtSec;
  hist.push({ t, spo2: v.spo2, map: v.map, pip: v.pip, pplat: v.pplat, paco2: v.paco2 });
  while (hist.length > 90) hist.shift();

  return {
    values: v,
    flags: f,
    text: { ...state.text, mode, ie },
    alarms: [...alarms],
    log,
    history: hist,
  };
}

export function clampVitals(values: Record<string, number>): Record<string, number> {
  const c = { ...values };
  if (c.fio2 != null) c.fio2 = clamp(c.fio2, 0.21, 1);
  if (c.peep != null) c.peep = clamp(c.peep, 0, 24);
  if (c.vt != null) c.vt = clamp(c.vt, 180, 900);
  if (c.rr != null) c.rr = clamp(c.rr, 4, 40);
  if (c.flowLpm != null) c.flowLpm = clamp(c.flowLpm, 20, 120);
  if (c.ti != null) c.ti = clamp(c.ti, 0.4, 2.2);
  if (c.pc != null) c.pc = clamp(c.pc, 5, 40);
  if (c.ps != null) c.ps = clamp(c.ps, 0, 25);
  if (c.trigger != null) c.trigger = clamp(c.trigger, 0.5, 8);
  return c;
}

export function evaluateCrisis(
  state: VentState,
  _caseDef: VentCase,
  dtSec: number,
): Partial<VentState> {
  if (state.outcome !== "playing" || state.arrested) return {};
  const v = state.values;
  const f = state.flags;
  const spo2 = n(v, "spo2", 96);
  const map = n(v, "map", 72);
  const pip = n(v, "pip", 22);
  const autoPeep = n(v, "autoPeep", 0);
  const ph = n(v, "ph", 7.35);

  let rate = 0;
  const reasons: string[] = [];
  if (spo2 < 70) {
    rate += 1.6;
    reasons.push("refractory hypoxemia");
  } else if (spo2 < 80) rate += 0.7;
  else if (spo2 < 88) rate += 0.2;

  if (map < 38) {
    rate += 1.5;
    reasons.push("no effective MAP");
  } else if (map < 48) rate += 0.8;
  else if (map < 58) rate += 0.25;

  if (autoPeep > 14 && map < 60) {
    rate += 0.5;
    reasons.push("obstructive shock from auto-PEEP");
  }
  if (f.tensionPtx && !f.chestTube) {
    rate += 0.9;
    reasons.push("tension pneumothorax");
  }
  if (f.acs && !f.decompressed && n(v, "iap", 8) > 28 && map < 58) {
    rate += 0.4;
    reasons.push("abdominal compartment syndrome");
  }
  if (f.mh && !f.dantrolene) {
    const temp = n(v, "temp", 37);
    const k = n(v, "k", 4);
    if (temp >= 41.5 || k >= 7.2 || ph < 7.05) {
      rate += 0.9;
      reasons.push("untreated malignant hyperthermia");
    } else {
      rate += 0.25;
    }
  }
  if (ph < 7.05) rate += 0.35;
  if (pip > 55) rate += 0.15;

  const instabilitySec = state.instabilitySec + rate * dtSec;
  const alarms = [...state.alarms];
  if (rate >= 0.7 && !alarms.includes("PRE-ARREST")) alarms.push("PRE-ARREST");
  if (rate < 0.25) {
    const i = alarms.indexOf("PRE-ARREST");
    if (i >= 0) alarms.splice(i, 1);
  }

  if (instabilitySec > 14) {
    return {
      arrested: true,
      arrestReason: reasons[0] ?? "uncorrected respiratory / hemodynamic collapse",
      instabilitySec,
      alarms,
    };
  }
  return { instabilitySec, alarms };
}
