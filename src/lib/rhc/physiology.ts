import type { RhcState } from "./types";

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

function recompute(v: Record<string, number>): Record<string, number> {
  const map = n(v, "map", 70);
  const ra = n(v, "ra", 8);
  const co = Math.max(n(v, "co", 5), 0.8);
  const paSys = n(v, "paSys", 28);
  const paDias = n(v, "paDias", 12);
  const paMean = n(v, "paMean", Math.round((paSys + 2 * paDias) / 3));
  const pcwp = n(v, "pcwp", 12);

  v.svr = ((map - ra) / co) * 80;
  v.ci = co / 2.0;
  v.cpo = (map * co) / 451;
  v.papi = (paSys - paDias) / Math.max(ra, 0.5);
  v.pvr = Math.max(0, (paMean - pcwp) / co);
  v.paMean = paMean;
  return v;
}

/** Continuous RHC physiology. Flags drive pathology; derived numbers follow. */
export function settlePhysiology(state: RhcState, dtSec = 0.5): Partial<RhcState> {
  const v = { ...state.values };
  const f = { ...state.flags };
  const alarms = new Set(state.alarms);
  const log = [...state.log];

  let map = n(v, "map", 70);
  let hr = n(v, "hr", 88);
  let ra = n(v, "ra", 8);
  let pcwp = n(v, "pcwp", 12);
  let co = n(v, "co", 5);
  let paSys = n(v, "paSys", 28);
  let paDias = n(v, "paDias", 12);
  let paMean = n(v, "paMean", 18);
  let rvSys = n(v, "rvSys", paSys);
  let svo2 = n(v, "svo2", 68);
  let lactate = n(v, "lactate", 1.4);
  let urine = n(v, "urine", 40);
  const pressors = n(v, "pressors", 0);
  const ino = n(v, "ino", 0);

  const tamponade = !!f.tamponade && !f.drained;
  const massivePe = !!f.massivePe && !f.peTreated;
  const needsMcs = !!f.needsMcs && !f.mcsOn;

  if (f.airEmbolus && f.sourceStopped && f.durants && (f.aspirated || f.highFiO2)) {
    f.airCleared = true;
    f.rvStrain = false;
  }
  const airLock = !!f.airEmbolus && !f.airCleared;

  let etco2 = n(v, "etco2", 34);
  let spo2 = n(v, "spo2", 96);

  // Untreated obstructive / crashing pump: lactate up, MAP down
  if (tamponade) {
    const eq = Math.max(ra, pcwp, paDias);
    ra = approach(ra, eq, 0.18);
    pcwp = approach(pcwp, eq, 0.18);
    paDias = approach(paDias, eq, 0.14);
    co = approach(co, 2.2, 0.08);
    map -= dtSec * 0.85;
    lactate += dtSec * 0.07;
    hr = approach(hr, 128, 0.08);
    alarms.add("EQUALIZATION");
  } else {
    alarms.delete("EQUALIZATION");
  }

  if (massivePe) {
    map -= dtSec * 0.75;
    lactate += dtSec * 0.08;
    co = approach(co, 2.0, 0.07);
    ra = approach(ra, 22, 0.08);
    paSys = approach(paSys, 54, 0.06);
    paMean = approach(paMean, 40, 0.06);
    alarms.add("RV STRAIN");
  } else if (airLock) {
    map -= dtSec * 0.8;
    lactate += dtSec * 0.09;
    co = approach(co, 1.9, 0.08);
    ra = approach(ra, 20, 0.1);
    pcwp = approach(pcwp, 8, 0.08);
    paSys = approach(paSys, 42, 0.06);
    paMean = approach(paMean, 30, 0.06);
    rvSys = approach(rvSys, 42, 0.06);
    etco2 = approach(etco2, 12, 0.12);
    spo2 = approach(spo2, 74, 0.1);
    svo2 = approach(svo2, 42, 0.08);
    hr = approach(hr, 132, 0.1);
    alarms.add("AIR EMBOLUS");
    alarms.add("RV STRAIN");
  } else if (!f.rvStrain && !f.rvInfarct && !f.precapPh) {
    alarms.delete("RV STRAIN");
  }
  if (!airLock) alarms.delete("AIR EMBOLUS");

  if (needsMcs) {
    map -= dtSec * 0.9;
    lactate += dtSec * 0.09;
    co = approach(co, 1.9, 0.08);
    alarms.add("LOW CPO / PAPi");
  } else if (n(v, "cpo", 1) >= 0.6 && n(v, "papi", 2) >= 1) {
    alarms.delete("LOW CPO / PAPi");
  }

  if (f.mcsOn) {
    co = approach(co, Math.max(co, 4.2), 0.12);
    map = approach(map, 74 + pressors * 4, 0.1);
    pcwp = approach(pcwp, Math.min(pcwp, 16), 0.08);
    ra = approach(ra, Math.min(ra, 12), 0.08);
    lactate = approach(lactate, 1.7, 0.06 * dtSec);
  }

  if (f.drained && !tamponade) {
    co = approach(co, Math.max(co, 4.4), 0.1);
    map = approach(map, 76 + pressors * 5, 0.1);
    ra = approach(ra, 8, 0.1);
    pcwp = approach(pcwp, 10, 0.1);
    lactate = approach(lactate, 1.5, 0.07 * dtSec);
  }

  if (f.peTreated) {
    co = approach(co, Math.max(co, 4.0), 0.1);
    map = approach(map, 74 + pressors * 4, 0.1);
    ra = approach(ra, 10, 0.1);
    paSys = approach(paSys, 36, 0.08);
    paMean = approach(paMean, 24, 0.08);
    paDias = approach(paDias, 16, 0.08);
    lactate = approach(lactate, 1.6, 0.06 * dtSec);
    alarms.delete("RV STRAIN");
  }

  if (f.airCleared) {
    co = approach(co, Math.max(co, 4.0), 0.12);
    map = approach(map, 74 + pressors * 4, 0.12);
    ra = approach(ra, 10, 0.12);
    pcwp = approach(pcwp, 12, 0.1);
    paSys = approach(paSys, 32, 0.1);
    paMean = approach(paMean, 20, 0.1);
    paDias = approach(paDias, 14, 0.1);
    etco2 = approach(etco2, 34, 0.14);
    spo2 = approach(spo2, 96, 0.14);
    svo2 = approach(svo2, 66, 0.1);
    lactate = approach(lactate, 1.6, 0.08 * dtSec);
    alarms.delete("AIR EMBOLUS");
    alarms.delete("RV STRAIN");
  }

  if (f.sepsis && !f.sourceTreated) {
    map = approach(map, 52 + pressors * 8, 0.06);
    lactate += dtSec * 0.03;
    svo2 = approach(svo2, 78, 0.05);
  } else if (f.sourceTreated) {
    lactate = approach(lactate, 1.6, 0.05 * dtSec);
    map = approach(map, 68 + pressors * 7, 0.06);
  }

  if (f.volumeOk && !tamponade && !massivePe && !airLock && !needsMcs) {
    if (f.hypovolemia || f.bleeding) {
      co = approach(co, Math.max(co, 4.4), 0.08);
      map = approach(map, Math.max(map, 70 + pressors * 5), 0.08);
      lactate = approach(lactate, 1.5, 0.06 * dtSec);
    }
  }

  if (f.fluidsStopped && f.highOutput) {
    pcwp = approach(pcwp, Math.min(pcwp, 16), 0.06);
    ra = approach(ra, Math.min(ra, 12), 0.06);
  }

  if (f.pulmVdOn && (f.precapPh || f.rvStrain || f.massivePe || f.peTreated)) {
    paSys = approach(paSys, Math.max(32, paSys - 6), 0.06);
    paMean = approach(paMean, Math.max(22, paMean - 5), 0.06);
    paDias = approach(paDias, Math.max(12, paDias - 3), 0.06);
    if (!f.postcapPh && !f.hfpef) {
      co = approach(co, co + 0.15, 0.05);
      ra = approach(ra, Math.max(6, ra - 1.5), 0.05);
    }
  }

  if (ino > 0 && !tamponade) {
    co = approach(co, co + ino * 0.08, 0.04);
  }

  // Perfusion recovery when the tank and the pump are adequate
  const perfused = map >= 64 && co >= 3.4 && !tamponade && !massivePe && !airLock && !needsMcs;
  if (perfused) {
    lactate = approach(lactate, 1.3, 0.045 * dtSec);
    urine = approach(urine, 50, 0.08);
    svo2 = approach(svo2, f.sepsis || f.highOutput || f.leftToRightShunt ? svo2 : 68, 0.04);
  } else {
    urine = approach(urine, 8, 0.06);
    if (!f.sepsis && !f.highOutput && !f.leftToRightShunt) {
      svo2 = approach(svo2, clamp(40 + co * 6, 30, 80), 0.05);
    }
  }

  if (f.rvStrain || f.rvInfarct) alarms.add("RV STRAIN");

  if (f.overwedge || f.falseWedge) alarms.add("WEDGE?");
  else alarms.delete("WEDGE?");

  if (f.notZeroed) alarms.add("TRANSDUCER");
  else alarms.delete("TRANSDUCER");

  if (map < 55) alarms.add("HYPOTENSION");
  else alarms.delete("HYPOTENSION");
  if (co < 2.4) alarms.add("LOW CO");
  else alarms.delete("LOW CO");
  if (lactate > 4) alarms.add("HIGH LACTATE");
  else alarms.delete("HIGH LACTATE");

  v.map = map;
  v.hr = hr;
  v.ra = ra;
  v.pcwp = pcwp;
  v.co = co;
  v.paSys = paSys;
  v.paDias = paDias;
  v.paMean = paMean;
  v.rvSys = rvSys;
  v.svo2 = svo2;
  v.lactate = lactate;
  v.urine = urine;
  v.etco2 = etco2;
  v.spo2 = spo2;
  v.pressors = pressors;
  v.ino = ino;

  recompute(v);
  const clamped = clampVitals(v);

  const hist = [...(state.history ?? [])];
  const t = state.timeSec + dtSec;
  hist.push({
    t,
    map: clamped.map,
    co: clamped.co,
    pcwp: clamped.pcwp,
    lactate: clamped.lactate,
  });
  while (hist.length > 90) hist.shift();

  return {
    values: clamped,
    flags: f,
    alarms: [...alarms],
    log,
    history: hist,
  };
}

export function clampVitals(values: Record<string, number>) {
  const v = { ...values };
  const box: Record<string, [number, number]> = {
    map: [28, 160],
    hr: [28, 200],
    ra: [-12, 40],
    rvSys: [8, 140],
    paSys: [8, 140],
    paDias: [0, 70],
    paMean: [4, 90],
    pcwp: [-8, 50],
    co: [0.8, 14],
    ci: [0.4, 7],
    svr: [150, 3200],
    pvr: [0, 30],
    svo2: [20, 98],
    papi: [0.05, 14],
    cpo: [0.08, 3.2],
    lactate: [0.4, 20],
    urine: [0, 200],
    pressors: [0, 5],
    ino: [0, 4],
    hb: [4, 18],
  };
  for (const [k, [lo, hi]] of Object.entries(box)) {
    if (typeof v[k] === "number") v[k] = clamp(v[k], lo, hi);
  }
  return v;
}
