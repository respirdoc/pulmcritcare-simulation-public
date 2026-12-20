import { hqFlow } from "./physiology";
import type { ImpellaMode } from "./types";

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

export interface AicWaveCtx {
  kind: AicKind;
  hr: number;
  pLevel: number;
  mode: ImpellaMode;
  aoSys: number;
  aoDias: number;
  lvSys: number;
  lvDias: number;
  mcMean: number;
  flowMean: number;
  native: number;
  seed: number;
}

export interface ImpellaWaveSample {
  t: number;
  ao: number;
  lv: number;
  motor: number;
  flow: number;
  deltaP: number;
  phase: number;
  beatIndex: number;
  rr: number;
  qrsAge: number;
}

function clamp(n: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, n));
}

function hash01(i: number, seed: number) {
  const x = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function noiseAt(t: number, seed: number, amp: number) {
  return (hash01(Math.floor(t * 220), seed) - 0.5) * amp;
}

export function wrap01(t: number) {
  return ((t % 1) + 1) % 1;
}

/** Mild beat-to-beat R–R jitter around the nominal interval. */
export function rrSec(beatIndex: number, hr: number, seed: number, kind: AicKind) {
  const bpm = kind === "vt" ? Math.max(hr, 160) : clamp(hr, 36, 200);
  const base = 60 / bpm;
  const spread = kind === "vt" ? 0.16 : 0.035;
  return base * (1 + (hash01(beatIndex, seed) - 0.5) * 2 * spread);
}

export function locateBeat(t: number, ctx: AicWaveCtx) {
  if (t >= 0) {
    let cursor = 0;
    let beat = 0;
    while (beat < 8000) {
      const rr = rrSec(beat, ctx.hr, ctx.seed, ctx.kind);
      if (cursor + rr > t || beat === 7999) {
        return { beatIndex: beat, rr, qrsAge: t - cursor, phase: (t - cursor) / rr };
      }
      cursor += rr;
      beat += 1;
    }
  } else {
    let end = 0;
    let beat = -1;
    while (beat > -8000) {
      const rr = rrSec(beat, ctx.hr, ctx.seed, ctx.kind);
      const start = end - rr;
      if (start <= t || beat === -7999) {
        return { beatIndex: beat, rr, qrsAge: t - start, phase: (t - start) / rr };
      }
      end = start;
      beat -= 1;
    }
  }
  return { beatIndex: 0, rr: 60 / Math.max(ctx.hr, 40), qrsAge: 0, phase: 0 };
}

function aorticUnfiltered(qrsAge: number, rr: number, sys: number, dias: number, narrow: boolean) {
  const pulse = Math.max(narrow ? 2.4 : 4, sys - dias);
  const open = 0.052;
  const peakAt = 0.118;
  const notchAt = Math.min(rr * 0.38, 0.32);
  const reboundAt = notchAt + 0.036;
  const tau = narrow ? 0.42 : 0.28;
  const pNotch = dias + pulse * (narrow ? 0.55 : 0.42);
  const dip = pNotch - Math.max(narrow ? 0.7 : 2.6, pulse * (narrow ? 0.07 : 0.16));

  if (qrsAge < open) {
    const tailAge = rr + qrsAge;
    return dias + (pNotch - dias) * Math.exp(-(tailAge - notchAt) / tau);
  }
  if (qrsAge < peakAt) {
    const u = (qrsAge - open) / Math.max(0.02, peakAt - open);
    const shaped = 1 - (1 - u) * (1 - u);
    return dias + pulse * shaped;
  }
  if (qrsAge < notchAt) {
    const u = (qrsAge - peakAt) / Math.max(0.03, notchAt - peakAt);
    return sys - (sys - pNotch) * u;
  }
  if (qrsAge < reboundAt) {
    if (qrsAge < notchAt + 0.016) {
      const u = (qrsAge - notchAt) / 0.016;
      return pNotch - (pNotch - dip) * u;
    }
    const u = (qrsAge - notchAt - 0.016) / 0.02;
    return dip + (pNotch - dip) * 0.72 * u;
  }
  const pRebound = dip + (pNotch - dip) * 0.72;
  return dias + (pRebound - dias) * Math.exp(-(qrsAge - reboundAt) / tau);
}

function ventricularUnfiltered(
  qrsAge: number,
  rr: number,
  sys: number,
  dias: number,
  suction: "none" | "dias" | "cont",
) {
  const qt = clamp(0.36 * Math.sqrt(rr), 0.24, 0.42);
  if (suction === "cont") {
    const chatter = Math.sin(qrsAge * 48) * 3.2;
    return Math.min(sys * 0.35, dias) + chatter - 4;
  }
  if (qrsAge < 0.045) {
    const u = qrsAge / 0.045;
    return dias + (sys - dias) * 0.12 * u;
  }
  if (qrsAge < 0.125) {
    const u = (qrsAge - 0.045) / 0.08;
    return dias + (sys - dias) * (0.12 + 0.88 * (1 - (1 - u) * (1 - u)));
  }
  if (qrsAge < qt) {
    const u = (qrsAge - 0.125) / Math.max(0.04, qt - 0.125);
    return sys - (sys - (dias + 6)) * u * 0.22;
  }
  if (qrsAge < qt + 0.07) {
    const u = (qrsAge - qt) / 0.07;
    const floor = suction === "dias" ? dias : dias + 1.5;
    return dias + 6 - (dias + 6 - floor) * u;
  }
  if (suction === "dias") {
    const mid = qt + 0.16;
    if (qrsAge < mid) {
      const u = (qrsAge - qt - 0.07) / 0.09;
      return dias - Math.max(8, Math.abs(dias) * 0.15) * Math.sin(Math.min(1, u) * Math.PI);
    }
    const recover = clamp((qrsAge - mid) / Math.max(0.08, rr - mid - 0.04), 0, 1);
    return dias * (1 - recover) + (dias + 3) * recover;
  }
  const fill = clamp((qrsAge - qt - 0.07) / Math.max(0.08, rr - qt - 0.1), 0, 1);
  return dias + fill * 1.4;
}

function sameChamber(kind: AicKind) {
  return kind === "in_lv" || kind === "in_ao" || kind === "rp_fail";
}

export function sampleAtTime(ctx: AicWaveCtx, t: number): ImpellaWaveSample {
  const loc = locateBeat(t, ctx);
  const { qrsAge, rr, beatIndex, phase } = loc;
  const narrow =
    ctx.kind === "low_native" ||
    ctx.kind === "ecmella" ||
    ctx.kind === "motor_fail" ||
    ctx.pLevel >= 8;
  const suction = ctx.kind === "dias_suction" ? "dias" : ctx.kind === "cont_suction" ? "cont" : "none";

  let ao: number;
  let lv: number;

  if (ctx.kind === "in_lv" || ctx.kind === "cont_suction") {
    lv = ventricularUnfiltered(qrsAge, rr, ctx.lvSys, ctx.lvDias, suction === "none" ? "none" : suction);
    ao = lv + 3 + noiseAt(t, ctx.seed + 2, 0.6);
  } else if (ctx.kind === "in_ao") {
    ao = aorticUnfiltered(qrsAge, rr, ctx.aoSys, ctx.aoDias, true);
    lv = ao - 4 + noiseAt(t, ctx.seed + 3, 0.5);
  } else if (ctx.kind === "vt") {
    const u = wrap01(qrsAge / Math.max(0.18, rr * 0.55));
    ao = ctx.aoDias + (ctx.aoSys - ctx.aoDias) * Math.max(0, Math.sin(u * Math.PI));
    lv = ctx.lvDias + (ctx.lvSys - ctx.lvDias) * Math.max(0, Math.sin((u + 0.04) * Math.PI));
  } else if (ctx.kind === "rp_seated" || ctx.kind === "rp_fail") {
    ao = aorticUnfiltered(qrsAge, rr, ctx.aoSys, ctx.aoDias, ctx.kind === "rp_fail");
    lv = ctx.lvDias + (ctx.lvSys - ctx.lvDias) * (0.4 + 0.2 * Math.sin(phase * Math.PI * 2));
  } else {
    ao = aorticUnfiltered(qrsAge, rr, ctx.aoSys, ctx.aoDias, narrow);
    if (ctx.kind === "ecmella" || ctx.kind === "motor_fail") {
      ao = ctx.aoDias + (ao - ctx.aoDias) * 0.28;
    }
    lv = ventricularUnfiltered(qrsAge, rr, ctx.lvSys, ctx.lvDias, suction);
    if (ctx.kind === "low_native") {
      lv = Math.min(lv, ctx.aoDias - 12);
    }
    if (ctx.kind === "afterload") {
      ao += 4;
    }
  }

  ao += noiseAt(t, ctx.seed, 0.45);
  lv += noiseAt(t, ctx.seed + 1, 0.4);

  const deltaP = ao - lv;
  const mode = ctx.mode;
  let flow = hqFlow(ctx.pLevel, mode, Math.max(0, deltaP));
  flow = 0.55 * flow + 0.45 * ctx.flowMean;
  if (suction !== "none") flow *= 0.62;

  let motor: number;
  if (ctx.kind === "motor_fail") {
    motor =
      ctx.mcMean * 0.42 +
      Math.sin(t * 31) * 14 +
      (hash01(Math.floor(t * 18), ctx.seed) > 0.93 ? 22 : 0) +
      noiseAt(t, ctx.seed + 4, 8);
  } else if (sameChamber(ctx.kind)) {
    motor = ctx.mcMean + Math.sin(phase * Math.PI * 2) * 5 + noiseAt(t, ctx.seed + 4, 3);
  } else if (suction !== "none") {
    const chatter = qrsAge > rr * 0.5 ? Math.sin(t * 70) * 18 : 0;
    motor = ctx.mcMean + deltaP * 0.55 + chatter + noiseAt(t, ctx.seed + 4, 6);
  } else {
    // Load is ΔP: diastole (LV empty, aorta still up) draws more current.
    motor = ctx.mcMean + (deltaP - 48) * 1.15 + noiseAt(t, ctx.seed + 4, 4);
    if (ctx.kind === "low_native" || ctx.kind === "ecmella") {
      motor = ctx.mcMean + (deltaP - 40) * 0.35 + noiseAt(t, ctx.seed + 4, 3);
    }
    if (ctx.kind === "afterload") motor += 18;
    if (ctx.kind === "vt") motor += Math.sin(t * 22) * 12;
  }

  return {
    t,
    ao,
    lv,
    motor,
    flow,
    deltaP,
    phase,
    beatIndex,
    rr,
    qrsAge,
  };
}

export function sampleWindow(ctx: AicWaveCtx, durationSec: number, hz = 200): ImpellaWaveSample[] {
  const n = Math.max(2, Math.round(durationSec * hz));
  const out: ImpellaWaveSample[] = [];
  for (let i = 0; i < n; i++) {
    out.push(sampleAtTime(ctx, i / hz));
  }
  return out;
}

export function waveCtxFromMetrics(m: {
  kind: AicKind;
  hr: number;
  pLevel: number;
  aoSys: number;
  aoDias: number;
  lvSys: number;
  lvDias: number;
  mcMean: number;
  flowMean: number;
  aoLabel: string;
}): AicWaveCtx {
  return {
    kind: m.kind,
    hr: m.hr,
    pLevel: m.pLevel,
    mode: m.aoLabel === "PA" ? "RP" : m.kind === "ecmella" ? "ecmella" : "CP",
    aoSys: m.aoSys,
    aoDias: m.aoDias,
    lvSys: m.lvSys,
    lvDias: m.lvDias,
    mcMean: m.mcMean,
    flowMean: m.flowMean,
    native: m.kind === "low_native" || m.kind === "ecmella" ? 0.5 : 1.6,
    seed: 17 + m.kind.length * 3 + Math.round(m.pLevel),
  };
}
