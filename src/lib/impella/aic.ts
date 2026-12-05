import type { ImpellaMode, ImpellaState } from "./types";

export type AicKind =
  | "seated"
  | "in_lv"
  | "in_ao"
  | "dias_suction"
  | "cont_suction"
  | "low_native"
  | "vt"
  | "rp_seated"
  | "rp_fail"
  | "afterload"
  | "motor_fail"
  | "ecmella";


export type AicScreen = "placement" | "purge";

export interface AicMetrics {
  kind: AicKind;
  pumpLabel: string;
  serial: string;
  aoSys: number;
  aoDias: number;
  aoMean: number;
  lvSys: number;
  lvDias: number;
  aoLabel: string;
  lvLabel: string;
  mcMax: number;
  mcMin: number;
  mcMean: number;
  flowMax: number;
  flowMin: number;
  flowMean: number;
  purgeFlow: number;
  purgePressure: number;
  co: number;
  cpo: number;
  papi: number;
  pLevel: number;
  hr: number;
  map: number;
  alarm: { tone: "red" | "yellow"; text: string } | null;
  positionOk: boolean;
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function n(v: Record<string, number>, key: string, fallback: number) {
  const x = v[key];
  return typeof x === "number" && !Number.isNaN(x) ? x : fallback;
}

function pumpLabel(mode: ImpellaMode) {
  if (mode === "5.5") return "Impella 5.5 With SmartAssist";
  if (mode === "RP") return "Impella RP With SmartAssist";
  return "Impella CP With SmartAssist";
}

export function classifyAic(state: ImpellaState, mode: ImpellaMode): AicKind {
  const f = state.flags;
  if (f.arrhythmia || f.vtStorm) return "vt";
  if (mode === "RP") return f.rvFail && !f.rvSupported ? "rp_fail" : "rp_seated";
  if (f.malposition) {
    const place = n(state.values, "placementSignal", 0.3);
    return place < 0.35 ? "in_lv" : "in_ao";
  }
  const suction = state.alarms.includes("SUCTION") || !!f.emptyLV;
  const p = n(state.values, "pLevel", 2);
  const cvp = n(state.values, "cvp", 10);
  if (suction && ((p >= 7 && cvp < 6) || (!!f.emptyLV && p >= 6))) return "cont_suction";
  if (suction) return "dias_suction";
  const native = n(state.values, "nativeCO", 1.2);
  if (native < 0.85 && !f.weanReady) return "low_native";
  return "seated";
}

export function aicMetrics(state: ImpellaState, mode: ImpellaMode): AicMetrics {
  const v = state.values;
  const f = state.flags;
  const kind = classifyAic(state, mode);
  const map = n(v, "map", 70);
  const hr = n(v, "hr", 96);
  const pcwp = n(v, "pcwp", 16);
  const cvp = n(v, "cvp", 10);
  const flow = n(v, "flow", 2);
  const pLevel = Math.round(n(v, "pLevel", 2));
  const native = n(v, "nativeCO", 1.2);
  const motor = n(v, "motorCurrent", 560);
  const cpo = n(v, "cpo", 0.6);
  const co = clamp(flow + native, 0.6, 9);
  const pulse = clamp(
    (f.lvLoaded ? 5 : 8) + native * 7.2 - (kind === "low_native" ? 10 : 0),
    4,
    48,
  );

  let aoSys = Math.round(map + pulse * 0.42);
  let aoDias = Math.round(map - pulse * 0.58);
  // SmartAssist LV is an estimate — ventricular morphology with a deep
  // diastolic valley is the visual signature, not a literal wedge number.
  let lvSys = aoSys + 8;
  let lvDias = Math.round(clamp(Math.min(pcwp * 0.45, 14), 4, 18));
  let mcPulse = 150;
  let flowPulse = clamp(0.18 + native * 0.08, 0.12, 0.55);

  if (kind === "in_lv") {
    aoSys = Math.round(map + 38);
    aoDias = Math.round(clamp(pcwp - 10, -18, 16));
    lvSys = aoSys + 4;
    lvDias = aoDias - 8;
    mcPulse = 8;
  } else if (kind === "in_ao") {
    aoSys = Math.round(map + pulse * 0.28);
    aoDias = Math.round(map - pulse * 0.22);
    lvSys = aoSys - 2;
    lvDias = aoDias - 4;
    mcPulse = 8;
  } else if (kind === "dias_suction") {
    lvDias = -Math.round(18 + Math.max(0, pLevel - 4) * 4);
    lvSys = aoSys + 4;
    mcPulse = 70;
    flowPulse = 0.55;
  } else if (kind === "cont_suction") {
    aoDias = Math.round(map - 8);
    aoSys = Math.round(map + 10);
    lvSys = aoSys;
    lvDias = -Math.round(36 + pLevel * 2);
    mcPulse = 22;
    flowPulse = 0.2;
  } else if (kind === "low_native") {
    aoSys = Math.round(map + 6);
    aoDias = Math.round(map - 5);
    lvSys = aoSys + 2;
    lvDias = Math.round(pcwp);
    mcPulse = 18;
    flowPulse = 0.08;
  } else if (kind === "vt") {
    aoSys = Math.round(map + 10);
    aoDias = Math.round(map - 8);
    lvSys = aoSys + 6;
    lvDias = Math.round(clamp(pcwp - 8, -20, 12));
    mcPulse = 40;
  } else if (kind === "rp_seated") {
    const paPulse = n(v, "paPulse", 20);
    aoSys = Math.round(cvp + paPulse + 8);
    aoDias = Math.round(cvp + 6);
    lvSys = Math.round(cvp + 4);
    lvDias = Math.round(cvp - 1);
    mcPulse = 80;
  } else if (kind === "rp_fail") {
    aoSys = Math.round(cvp + 10);
    aoDias = Math.round(cvp + 4);
    lvSys = Math.round(cvp + 3);
    lvDias = Math.round(cvp);
    mcPulse = 16;
  }

  if (mode === "ecmella" && f.lvLoaded && kind === "seated") {
    aoSys = Math.round(map + 4);
    aoDias = Math.round(map - 3);
    lvSys = Math.round(pcwp + 18);
    lvDias = Math.round(pcwp);
  }

  const aoMean = Math.round((aoSys + 2 * aoDias) / 3);
  const mcMean = Math.round(motor);
  const mcMax = Math.round(mcMean + mcPulse * 0.55);
  const mcMin = Math.round(Math.max(80, mcMean - mcPulse * 0.45));
  const flowMean = Number(flow.toFixed(1));
  const flowMax = Number((flow + flowPulse).toFixed(1));
  const flowMin = Number(Math.max(0.2, flow - flowPulse * 0.7).toFixed(1));

  const rp = mode === "RP";
  let alarm: AicMetrics["alarm"] = null;
  if (state.alarms.includes("PURGE") || (f.purgeFail && !f.purgeFixed)) {
    alarm = { tone: "red", text: "Purge Pressure High" };
  } else if (kind === "cont_suction") {
    alarm = { tone: "red", text: "Impella Suction" };
  } else if (kind === "dias_suction") {
    alarm = { tone: "yellow", text: "Impella Suction" };
  } else if (kind === "in_lv") {
    alarm = { tone: "red", text: "Impella Position in Ventricle" };
  } else if (kind === "in_ao") {
    alarm = { tone: "red", text: "Impella Position in Aorta" };
  } else if (kind === "vt") {
    alarm = { tone: "yellow", text: "Placement Signal Not Reliable" };
  } else if (state.alarms.includes("SUCTION")) {
    alarm = { tone: "yellow", text: "Impella Suction" };
  }

  const caseSerial = (state.text.mode ?? "CP").replace(/\W/g, "").slice(0, 4);
  return {
    kind,
    pumpLabel: pumpLabel(mode),
    serial: `PCC-${caseSerial}-${String(pLevel).padStart(2, "0")}184`,
    aoSys,
    aoDias,
    aoMean,
    lvSys,
    lvDias,
    aoLabel: rp ? "PA" : "Ao",
    lvLabel: rp ? "CVP" : "LV",
    mcMax,
    mcMin,
    mcMean,
    flowMax,
    flowMin,
    flowMean,
    purgeFlow: Math.round(n(v, "purgeFlow", 14)),
    purgePressure: Math.round(n(v, "purgePressure", 460)),
    co: Number(co.toFixed(1)),
    cpo: Number(cpo.toFixed(1)),
    papi: Number(n(v, "papi", 1.4).toFixed(1)),
    pLevel,
    hr,
    map,
    alarm,
    positionOk: kind === "seated" || kind === "rp_seated",
  };
}

function bump(t: number, c: number, w: number, a: number) {
  const d = (t - c) / w;
  return a * Math.exp(-d * d);
}

function wrap(t: number) {
  return ((t % 1) + 1) % 1;
}

function phaseHash(t: number) {
  const x = Math.sin(t * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

/** Aortic / outlet placement signal, 0–1 of one beat. Returns mmHg. */
export function aoWave(t: number, m: AicMetrics): number {
  const u = wrap(t);
  const base = m.aoDias;
  const amp = Math.max(4, m.aoSys - m.aoDias);
  if (m.kind === "in_lv" || m.kind === "cont_suction") {
    const sys = bump(u, 0.3, 0.07, 1);
    return base + amp * sys + bump(u, 0.12, 0.04, amp * 0.08);
  }
  if (m.kind === "in_ao" || m.kind === "low_native" || m.kind === "ecmella" || m.kind === "motor_fail") {
    return base + amp * (0.45 + 0.55 * bump(u, 0.32, 0.12, 1));
  }
  if (m.kind === "vt") {
    const u2 = wrap(t * 1.7);
    return base + amp * bump(u2, 0.28, 0.08, 1);
  }
  const sys = bump(u, 0.3, 0.085, 1);
  const notch = bump(u, 0.46, 0.028, 0.22);
  const decay = Math.max(0, 1 - (u - 0.34) * 1.15);
  return base + amp * (sys * 0.92 + notch + decay * 0.12);
}

/** LV / inlet estimated waveform, mmHg. */
export function lvWave(t: number, m: AicMetrics): number {
  const u = wrap(t);
  const base = m.lvDias;
  const amp = Math.max(8, m.lvSys - m.lvDias);
  if (m.kind === "in_ao") {
    return aoWave(t, m) - 6;
  }
  if (m.kind === "low_native") {
    // Ventricular, but the peak must stay below Ao — AV never opens.
    const ceiling = Math.min(m.lvSys, m.aoDias - 14);
    const sys = bump(u, 0.28, 0.07, 1);
    return Math.min(ceiling, base + Math.max(10, ceiling - base) * sys);
  }
  if (m.kind === "ecmella" || m.kind === "motor_fail") {
    const sys = bump(u, 0.3, 0.09, 1);
    return base + amp * (0.35 + 0.65 * sys);
  }
  if (m.kind === "vt") {
    const u2 = wrap(t * 1.7 + 0.04);
    return base + amp * bump(u2, 0.26, 0.07, 1);
  }
  const sys = bump(u, 0.28, 0.065, 1);
  const rise = bump(u, 0.18, 0.04, 0.15);
  let dias = 0;
  if (m.kind === "dias_suction" || m.kind === "cont_suction") {
    dias = -bump(u, 0.72, 0.14, 0.55);
  } else {
    dias = bump(u, 0.78, 0.12, 0.08);
  }
  return base + amp * (sys + rise * 0.1) + (m.lvSys - m.lvDias) * dias * 0.15;
}

/** Motor current, mA. */
export function motorWave(t: number, m: AicMetrics): number {
  const u = wrap(t);
  const mid = m.mcMean;
  const amp = Math.max(4, (m.mcMax - m.mcMin) / 2);
  if (m.kind === "in_lv" || m.kind === "in_ao" || m.kind === "rp_fail") {
    return mid + Math.sin(u * Math.PI * 2) * Math.min(8, amp * 0.15);
  }
  if (m.kind === "low_native") {
    // AV closed: small cyclic LV–Ao gradient, not a flat line and not a full pulse.
    return mid + Math.max(8, amp * 0.9) * Math.sin(u * Math.PI * 2);
  }
  if (m.kind === "motor_fail") {
    return mid + Math.sin(u * Math.PI * 2) * 6 + Math.sin(u * 31) * 14 + (phaseHash(t) > 0.93 ? 22 : 0);
  }
  if (m.kind === "ecmella") {
    return mid + amp * 0.22 * (bump(u, 0.32, 0.12, 1) - 0.2);
  }
  if (m.kind === "vt") {
    const u2 = wrap(t * 1.7);
    return mid + amp * 0.7 * Math.sin(u2 * Math.PI * 2) + Math.sin(phaseHash(t) * 12.7) * 10;
  }
  if (m.kind === "cont_suction") {
    return mid + amp * 0.25 * Math.sin(u * Math.PI * 2) + Math.sin(u * 40) * 18;
  }
  if (m.kind === "dias_suction") {
    const pulse = bump(u, 0.3, 0.1, 1) - 0.35;
    return mid + amp * pulse + (u > 0.55 && u < 0.85 ? Math.sin(u * 70) * 22 : 0);
  }
  const pulse = bump(u, 0.32, 0.1, 1) - bump(u, 0.7, 0.16, 0.25);
  return mid + amp * pulse;
}

export function beatPhase(nowSec: number, hr: number, kind: AicKind) {
  const bpm = kind === "vt" ? Math.max(hr, 160) : hr;
  return (nowSec * bpm) / 60;
}
