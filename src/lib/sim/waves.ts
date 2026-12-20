import { chatterSample } from "./physiology";
import type { SimState } from "./types";

export interface EcmoWaveCtx {
  hr: number;
  aoSys: number;
  aoDias: number;
  map: number;
  pp: number;
  cvp: number;
  pven: number;
  flow: number;
  rpm: number;
  chatter: boolean;
  arrested: boolean;
  va: boolean;
  seed: number;
}

export interface EcmoWaveSample {
  t: number;
  abp: number;
  cvp: number;
  pven: number;
  flow: number;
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

export function rrSec(beatIndex: number, hr: number, seed: number) {
  const bpm = clamp(hr, 0, 200);
  if (bpm < 8) return 1.2;
  const base = 60 / bpm;
  return base * (1 + (hash01(beatIndex, seed) - 0.5) * 0.06);
}

export function locateBeat(t: number, ctx: EcmoWaveCtx) {
  const hr = ctx.arrested ? 0 : ctx.hr;
  if (hr < 8) {
    return { beatIndex: 0, rr: 1.2, qrsAge: wrap01(t / 1.2) * 1.2, phase: wrap01(t / 1.2) };
  }
  if (t >= 0) {
    let cursor = 0;
    let beat = 0;
    while (beat < 8000) {
      const rr = rrSec(beat, hr, ctx.seed);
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
      const rr = rrSec(beat, hr, ctx.seed);
      const start = end - rr;
      if (start <= t || beat === -7999) {
        return { beatIndex: beat, rr, qrsAge: t - start, phase: (t - start) / rr };
      }
      end = start;
      beat -= 1;
    }
  }
  return { beatIndex: 0, rr: 60 / Math.max(hr, 40), qrsAge: 0, phase: 0 };
}

function aorticUnfiltered(qrsAge: number, rr: number, sys: number, dias: number) {
  const pulse = Math.max(2.2, sys - dias);
  const open = 0.05;
  const peakAt = 0.12;
  const notchAt = Math.min(rr * 0.38, 0.32);
  const reboundAt = notchAt + 0.034;
  const tau = pulse < 12 ? 0.46 : 0.28;
  const pNotch = dias + pulse * (pulse < 12 ? 0.58 : 0.42);
  const dip = pNotch - Math.max(pulse < 12 ? 0.6 : 2.2, pulse * (pulse < 12 ? 0.06 : 0.15));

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
    return dip + (pNotch - dip) * 0.7 * u;
  }
  const pRebound = dip + (pNotch - dip) * 0.7;
  return dias + (pRebound - dias) * Math.exp(-(qrsAge - reboundAt) / tau);
}

function cvpUnfiltered(qrsAge: number, rr: number, mean: number) {
  const a = Math.exp(-(((qrsAge - 0.08) / 0.045) * ((qrsAge - 0.08) / 0.045))) * 1.6;
  const v = Math.exp(-(((qrsAge - rr * 0.42) / 0.06) * ((qrsAge - rr * 0.42) / 0.06))) * 1.3;
  const y = Math.exp(-(((qrsAge - rr * 0.55) / 0.05) * ((qrsAge - rr * 0.55) / 0.05))) * 1.1;
  return mean + a + v - y;
}

export function sampleAtTime(ctx: EcmoWaveCtx, t: number): EcmoWaveSample {
  const beat = locateBeat(t, ctx);
  const sys = ctx.arrested ? ctx.map + 1 : ctx.aoSys;
  const dias = ctx.arrested ? ctx.map - 1 : ctx.aoDias;
  let abp = ctx.arrested
    ? ctx.map + Math.sin(t * 2.2) * 0.6
    : aorticUnfiltered(beat.qrsAge, beat.rr, sys, dias);
  abp += noiseAt(t, ctx.seed, ctx.pp < 10 ? 0.25 : 0.45);

  const cvp = cvpUnfiltered(beat.qrsAge, beat.rr, ctx.cvp) + noiseAt(t, ctx.seed + 3, 0.18);

  let pven = ctx.pven;
  let flow = ctx.flow;
  if (ctx.chatter) {
    const chatter = chatterSample(t, ctx.seed);
    pven = clamp(ctx.pven + chatter.spike * 0.85, -140, -48);
    flow = clamp(ctx.flow * chatter.collapse, 0, 8);
  } else {
    const pulse = ctx.va ? 0.04 : 0.08;
    flow = ctx.flow + Math.sin(t * (ctx.rpm / 60) * Math.PI * 2) * pulse + noiseAt(t, ctx.seed + 5, 0.02);
    pven = ctx.pven + Math.sin(t * 1.7) * 1.4 + noiseAt(t, ctx.seed + 7, 0.35);
  }

  return {
    t,
    abp,
    cvp,
    pven,
    flow,
    phase: beat.phase,
    beatIndex: beat.beatIndex,
    rr: beat.rr,
    qrsAge: beat.qrsAge,
  };
}

export function sampleWindow(ctx: EcmoWaveCtx, durationSec: number, samples: number) {
  const out: EcmoWaveSample[] = [];
  const n = Math.max(2, samples);
  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1)) * durationSec;
    out.push(sampleAtTime(ctx, t));
  }
  return out;
}

function num(v: Record<string, number>, key: string, fallback: number) {
  const x = v[key];
  return typeof x === "number" && !Number.isNaN(x) ? x : fallback;
}

export function waveCtxFromState(state: SimState): EcmoWaveCtx {
  const v = state.values;
  const pp = num(v, "pp", state.flags.vaMode ? 14 : 38);
  const map = num(v, "map", 70);
  return {
    hr: state.arrested ? 0 : num(v, "hr", 90),
    aoSys: num(v, "aoSys", map + (pp * 2) / 3),
    aoDias: num(v, "aoDias", map - pp / 3),
    map,
    pp,
    cvp: num(v, "cvp", 10),
    pven: num(v, "pven", -40),
    flow: num(v, "flow", 3.5),
    rpm: num(v, "rpm", 3200),
    chatter: (v.chatter ?? 0) > 0.5 || state.alarms.includes("CHATTER / SUCTION"),
    arrested: state.arrested,
    va: !!state.flags.vaMode,
    seed: Math.round(num(v, "rpm", 3200) + num(v, "hr", 90)),
  };
}

export function demoCtx(kind: "vv" | "va" | "chatter" | "narrow"): EcmoWaveCtx {
  if (kind === "chatter") {
    return {
      hr: 118,
      aoSys: 108,
      aoDias: 62,
      map: 77,
      pp: 46,
      cvp: 4,
      pven: -96,
      flow: 2.4,
      rpm: 3600,
      chatter: true,
      arrested: false,
      va: false,
      seed: 11,
    };
  }
  if (kind === "narrow") {
    return {
      hr: 92,
      aoSys: 78,
      aoDias: 72,
      map: 74,
      pp: 6,
      cvp: 20,
      pven: -48,
      flow: 4.5,
      rpm: 3800,
      chatter: false,
      arrested: false,
      va: true,
      seed: 9,
    };
  }
  if (kind === "va") {
    return {
      hr: 96,
      aoSys: 92,
      aoDias: 70,
      map: 77,
      pp: 22,
      cvp: 12,
      pven: -40,
      flow: 3.8,
      rpm: 3400,
      chatter: false,
      arrested: false,
      va: true,
      seed: 7,
    };
  }
  return {
    hr: 88,
    aoSys: 118,
    aoDias: 72,
    map: 87,
    pp: 46,
    cvp: 11,
    pven: -42,
    flow: 3.6,
    rpm: 3500,
    chatter: false,
    arrested: false,
    va: false,
    seed: 5,
  };
}
