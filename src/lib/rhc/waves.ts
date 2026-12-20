import type { RhcState } from "./types";

export type PacKind =
  | "normal"
  | "tamponade"
  | "largeV"
  | "overwedge"
  | "strain"
  | "low"
  | "largeA"
  | "afib"
  | "stillPa"
  | "high"
  | "constrict"
  | "cannon";

/** Kept as an alias so the live console can import the same union. */
export type WaveKind = PacKind;

export type PacChannel = "ra" | "rv" | "pa" | "pcwp";

export interface WaveCtx {
  hr: number;
  ra: number;
  rvSys: number;
  rvEdp: number;
  paSys: number;
  paDias: number;
  paMean: number;
  pcwp: number;
  kind: PacKind;
  raKind: PacKind;
  pcwpKind: PacKind;
  afib: boolean;
  cannon: boolean;
  trSevere: boolean;
  largeV: boolean;
  largeA: boolean;
  tamponade: boolean;
  constrict: boolean;
  strain: boolean;
  overwedge: boolean;
  stillPa: boolean;
  notZeroed: boolean;
  ventilated: boolean;
  respRate: number;
  seed: number;
}

export interface WaveSample {
  t: number;
  ecg: number;
  ra: number;
  rv: number;
  pa: number;
  pcwp: number;
  phase: number;
  beatIndex: number;
  rr: number;
  qrsAge: number;
}

export interface WaveMarks {
  a?: number;
  c?: number;
  x?: number;
  v?: number;
  y?: number;
  sys?: number;
  notch?: number;
  dias?: number;
  edp?: number;
}

const FILTER_DT = 0.002;
const FILTER_WARM_SEC = 0.09;

function clamp(n: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, n));
}

function n(v: Record<string, number>, key: string, fallback: number) {
  const x = v[key];
  return typeof x === "number" && !Number.isNaN(x) ? x : fallback;
}

export function bump(t: number, center: number, width: number, amp: number) {
  const d = (t - center) / width;
  return amp * Math.exp(-d * d);
}

export function wrap01(t: number) {
  return ((t % 1) + 1) % 1;
}

function hash01(i: number, seed: number) {
  const x = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function noiseAt(t: number, seed: number) {
  return (hash01(Math.floor(t * 240), seed) - 0.5) * 0.22;
}

/**
 * Physiologic PCWP delay before catheter filtering.
 * Observed RA→PCWP peak lag lands in ~130–160 ms after the transducer filter.
 */
export function pcwpDelaySec(hr: number) {
  const rr = 60 / clamp(hr, 30, 200);
  return clamp(0.098 + 0.022 * rr, 0.105, 0.125);
}

export function qtSec(hr: number) {
  const rr = 60 / clamp(hr, 30, 200);
  return clamp(0.39 * Math.sqrt(rr), 0.26, 0.46);
}

export function prSec(hr: number) {
  return clamp(0.16 - 0.00025 * (hr - 70), 0.12, 0.2);
}

function meanRr(hr: number) {
  return 60 / clamp(hr, 28, 200);
}

/** Beat-to-beat R-R. Sinus arrhythmia is small; AFib is irregularly irregular. */
export function rrForBeat(beatIndex: number, ctx: WaveCtx) {
  const base = meanRr(ctx.hr);
  if (ctx.afib) {
    const u = hash01(beatIndex + 3, ctx.seed + 11);
    const v = hash01(beatIndex * 3 + 1, ctx.seed + 29);
    return clamp(base * (0.58 + 0.86 * u + 0.18 * v), 0.28, 1.7);
  }
  const rsa = 0.035 * Math.sin(beatIndex * 0.73 + ctx.seed) + 0.018 * Math.sin(beatIndex * 1.91);
  return clamp(base * (1 + rsa), 0.28, 1.8);
}

export function locateBeat(t: number, ctx: WaveCtx) {
  const target = Math.max(0, t);
  let start = 0;
  let i = 0;
  for (;;) {
    const rr = rrForBeat(i, ctx);
    if (start + rr > target || i > 20000) {
      return { beatIndex: i, start, rr, qrsAge: target - start, phase: (target - start) / rr };
    }
    start += rr;
    i += 1;
  }
}

function respShape(t: number, ctx: WaveCtx) {
  const period = 60 / clamp(ctx.respRate, 8, 36);
  const u = wrap01(t / period);
  // Inspiration occupies ~40% of the cycle; expiration is slower.
  if (u < 0.4) return Math.sin((u / 0.4) * Math.PI);
  return 0;
}

/** Pleural swing added to chamber pressure. Spontaneous inspiration is negative. */
export function respiratoryOffset(t: number, ctx: WaveCtx, channel: PacChannel | "ecg") {
  if (channel === "ecg") return 0;
  const swing = respShape(t, ctx);
  const amp = channel === "ra" || channel === "rv" ? 2.4 : 3.4;
  return ctx.ventilated ? amp * swing : -amp * swing;
}

function gauss(t: number, center: number, width: number, amp: number) {
  return bump(t, center, width, amp);
}

function ecgAt(t: number, ctx: WaveCtx) {
  const loc = locateBeat(t, ctx);
  const { qrsAge, rr, beatIndex } = loc;
  const qt = qtSec(ctx.hr);
  let y = 0.02 * Math.sin(t * 2.1);

  if (ctx.afib) {
    y += 0.045 * Math.sin(t * 38 + ctx.seed) + 0.03 * Math.sin(t * 51);
  } else if (ctx.cannon) {
    // AV dissociation: P waves march independently of QRS.
    const pPeriod = 60 / 78;
    const pAge = ((t % pPeriod) + pPeriod) % pPeriod;
    y += gauss(pAge, 0.04, 0.018, 0.18);
  } else {
    const pr = prSec(ctx.hr);
    const pCenter = rr - pr + 0.035;
    y += gauss(qrsAge, pCenter, 0.018, 0.2);
    // Previous-beat P if we wrapped near t=0 of a short strip.
    y += gauss(qrsAge, -pr + 0.035, 0.018, 0.2);
  }

  // QRS
  y += gauss(qrsAge, 0.012, 0.006, -0.12);
  y += gauss(qrsAge, 0.028, 0.008, 1.15);
  y += gauss(qrsAge, 0.046, 0.007, -0.22);
  // T
  y += gauss(qrsAge, qt * 0.72, 0.038, 0.32);
  // leftover from previous QRS tail is negligible
  void beatIndex;
  return y;
}

function raUnfiltered(t: number, ctx: WaveCtx) {
  const loc = locateBeat(t, ctx);
  const { qrsAge, rr } = loc;
  const qt = qtSec(ctx.hr);
  const pr = prSec(ctx.hr);
  const mean = ctx.ra;
  const kind = ctx.raKind;
  const pulse = ctx.tamponade || ctx.constrict ? 3.2 : ctx.notZeroed ? 1.4 : 3.6;

  let aAmp = pulse * 1.05;
  let vAmp = pulse * 0.82;
  let xAmp = pulse * 0.72;
  let yAmp = pulse * 0.88;
  if (kind === "high" || ctx.kind === "high") {
    aAmp *= 1.15;
    vAmp *= 1.2;
  }
  if (ctx.largeA) aAmp *= 1.85;
  if (ctx.afib) aAmp = 0;
  if (ctx.tamponade) {
    yAmp *= 0.02;
    xAmp *= 0.9;
    vAmp *= 0.55;
  }
  if (ctx.constrict) {
    xAmp *= 1.55;
    yAmp *= 1.7;
    aAmp *= 0.85;
  }
  if (ctx.trSevere) {
    vAmp = Math.max(vAmp, (ctx.rvSys - mean) * 0.55);
    aAmp *= ctx.afib ? 0 : 0.45;
    xAmp *= 0.25;
  }
  if (kind === "low" || ctx.notZeroed) {
    aAmp *= 0.45;
    vAmp *= 0.4;
  }

  const aCenter = rr - pr + 0.07;
  const cCenter = 0.045;
  const xCenter = 0.16;
  const vCenter = qt + 0.02;
  const yCenter = qt + 0.11;

  if (ctx.tamponade) {
    let p = mean;
    if (!ctx.afib && !ctx.cannon) {
      p += gauss(qrsAge, aCenter, 0.024, aAmp * 0.45);
      p += gauss(qrsAge, aCenter - rr, 0.024, aAmp * 0.45);
    }
    p += gauss(qrsAge, cCenter, 0.016, pulse * 0.18);
    p -= gauss(qrsAge, xCenter, 0.04, xAmp);
    if (qrsAge >= qt - 0.05) {
      const rise = clamp((qrsAge - (qt - 0.05)) / 0.08, 0, 1);
      p = Math.max(p, mean + vAmp * 0.5 * Math.min(1, rise));
    }
    return p;
  }

  let p = mean;
  if (!ctx.afib && !ctx.cannon) {
    p += gauss(qrsAge, aCenter, 0.028, aAmp);
    p += gauss(qrsAge, aCenter - rr, 0.028, aAmp);
  }
  if (ctx.cannon) {
    const pPeriod = 60 / 78;
    const pAge = ((t % pPeriod) + pPeriod) % pPeriod;
    const atrialKick = gauss(pAge, 0.09, 0.03, 1);
    const inSystole = qrsAge > 0.04 && qrsAge < qt;
    p += atrialKick * (inSystole ? pulse * 2.4 : pulse * 0.7);
  }
  p += gauss(qrsAge, cCenter, 0.016, pulse * 0.28);
  p -= gauss(qrsAge, xCenter, 0.04, xAmp);
  if (ctx.trSevere) {
    // Ventricularized RA: systolic wave tracking RV ejection.
    const sys = clamp((qrsAge - 0.04) / Math.max(0.08, qt - 0.04), 0, 1);
    const vent =
      qrsAge < 0.04
        ? 0
        : qrsAge < qt
          ? Math.sin(sys * Math.PI) * vAmp
          : gauss(qrsAge, qt + 0.04, 0.05, vAmp * 0.25);
    p += vent;
  } else {
    p += gauss(qrsAge, vCenter, 0.045, vAmp);
  }
  if (!ctx.tamponade) p -= gauss(qrsAge, yCenter, 0.038, yAmp);
  return p;
}

function rvUnfiltered(t: number, ctx: WaveCtx) {
  const loc = locateBeat(t, ctx);
  const { qrsAge, rr } = loc;
  const qt = qtSec(ctx.hr);
  const pr = prSec(ctx.hr);
  const edp = ctx.rvEdp;
  const sys = ctx.rvSys;
  const aKick = ctx.afib ? 0 : ctx.largeA ? 3.4 : 2.1;

  let p: number;
  if (qrsAge < 0.035) {
    p = edp + (ctx.afib ? 0 : gauss(qrsAge, 0.0, 0.02, aKick * 0.3));
  } else if (qrsAge < 0.1) {
    const u = (qrsAge - 0.035) / 0.065;
    const late = ctx.strain ? u * u : u;
    p = edp + (sys - edp) * late;
  } else if (qrsAge < qt * 0.62) {
    const u = (qrsAge - 0.1) / Math.max(0.04, qt * 0.62 - 0.1);
    const plateau = ctx.strain ? 0.08 : 0.03;
    p = sys - (sys - edp) * plateau * u;
    if (ctx.strain) p -= gauss(qrsAge, 0.14, 0.03, (sys - edp) * 0.06);
  } else if (qrsAge < qt + 0.02) {
    const u = (qrsAge - qt * 0.62) / Math.max(0.04, qt + 0.02 - qt * 0.62);
    p = sys * (1 - u) + (edp - (ctx.constrict ? 3.5 : 0.4)) * u;
  } else if (ctx.constrict) {
    const dipAge = qrsAge - qt;
    if (dipAge < 0.05) {
      p = edp - 3.5 + dipAge * 10;
    } else if (dipAge < 0.12) {
      const u = (dipAge - 0.05) / 0.07;
      p = edp - 3.0 + 3.2 * u;
    } else {
      p = edp + 0.2;
    }
  } else {
    const fill = clamp((qrsAge - qt) / Math.max(0.08, rr - qt - pr), 0, 1);
    p = edp - 0.4 + fill * 0.6;
  }

  if (!ctx.afib) {
    const aCenter = rr - pr + 0.07;
    p += gauss(qrsAge, aCenter, 0.026, aKick);
    p += gauss(qrsAge, aCenter - rr, 0.026, aKick);
  }
  if (ctx.tamponade) {
    // Equalized diastolic plateau near RA / PCWP.
    if (qrsAge > qt) p = edp + (p - edp) * 0.35;
  }
  return p;
}

function paUnfiltered(t: number, ctx: WaveCtx) {
  const loc = locateBeat(t, ctx);
  const { qrsAge } = loc;
  const qt = qtSec(ctx.hr);
  const delay = ctx.strain ? 0.055 : 0.038;
  const sys = ctx.paSys;
  const dias = ctx.paDias;
  const open = delay;
  const peakAt = delay + (ctx.strain ? 0.09 : 0.055);
  const notchAt = qt + 0.01;
  const reboundAt = notchAt + 0.035;
  const tau = ctx.strain ? 0.34 : 0.26;

  if (qrsAge < open) {
    // Late diastole of this beat is the Windkessel tail of the previous beat.
    const prev = locateBeat(Math.max(0, t - qrsAge - 0.001), ctx);
    const tailAge = prev.rr + qrsAge;
    const pNotch = dias + (sys - dias) * 0.42;
    return dias + (pNotch - dias) * Math.exp(-(tailAge - notchAt) / tau);
  }
  if (qrsAge < peakAt) {
    const u = (qrsAge - open) / Math.max(0.02, peakAt - open);
    const shaped = ctx.strain ? u * u * (1.15 - 0.15 * u) : 1 - (1 - u) * (1 - u);
    const notchUp = ctx.strain ? gauss(qrsAge, open + 0.03, 0.012, (sys - dias) * 0.08) : 0;
    return dias + (sys - dias) * shaped + notchUp;
  }
  if (qrsAge < notchAt) {
    const u = (qrsAge - peakAt) / Math.max(0.03, notchAt - peakAt);
    const pNotch = dias + (sys - dias) * 0.42;
    return sys - (sys - pNotch) * u;
  }
  if (qrsAge < reboundAt) {
    const pNotch = dias + (sys - dias) * 0.42;
    const dip = pNotch - Math.max(2.4, (sys - dias) * 0.12);
    if (qrsAge < notchAt + 0.016) {
      const u = (qrsAge - notchAt) / 0.016;
      return pNotch - (pNotch - dip) * u;
    }
    const u = (qrsAge - notchAt - 0.016) / 0.019;
    return dip + (pNotch - dip) * 0.55 * u;
  }
  const pRebound = dias + (sys - dias) * 0.42 - Math.max(2.4, (sys - dias) * 0.12) * 0.45;
  return dias + (pRebound - dias) * Math.exp(-(qrsAge - reboundAt) / tau);
}

function pcwpUnfiltered(t: number, ctx: WaveCtx) {
  if (ctx.stillPa) return paUnfiltered(t, ctx);
  if (ctx.overwedge) {
    const mean = ctx.pcwp;
    return mean + 0.35 * Math.sin(t * 2.2);
  }

  const delay = pcwpDelaySec(ctx.hr);
  const td = t - delay;
  const loc = locateBeat(Math.max(0, td), ctx);
  const { qrsAge, rr } = loc;
  const qt = qtSec(ctx.hr);
  const pr = prSec(ctx.hr);
  const mean = ctx.pcwp;
  const pulse = ctx.tamponade ? 2.6 : ctx.notZeroed ? 1.2 : 4.4;

  let aAmp = pulse * 0.95;
  let vAmp = pulse * 1.05;
  let xAmp = pulse * 0.55;
  let yAmp = pulse * 0.7;
  if (ctx.kind === "high" || ctx.pcwpKind === "high") {
    aAmp *= 1.12;
    vAmp *= 1.18;
  }
  if (ctx.largeA) aAmp *= 2.05;
  if (ctx.largeV) {
    vAmp = Math.max(18, ctx.pcwp * 0.85 + 16);
    yAmp *= 1.45;
    aAmp *= 0.7;
  }
  if (ctx.afib) aAmp = 0;
  if (ctx.tamponade) yAmp *= 0.03;
  if (ctx.constrict) {
    yAmp *= 1.75;
    xAmp *= 1.4;
  }
  if (ctx.pcwpKind === "low") {
    aAmp *= 0.4;
    vAmp *= 0.4;
  }

  const aCenter = rr - pr + 0.08;
  const xCenter = 0.18;
  const vCenter = qt + 0.04;
  const yCenter = qt + 0.13;

  if (ctx.tamponade) {
    let p = mean;
    if (!ctx.afib && !ctx.cannon) {
      p += gauss(qrsAge, aCenter, 0.03, aAmp);
      p += gauss(qrsAge, aCenter - rr, 0.03, aAmp);
    }
    p -= gauss(qrsAge, xCenter, 0.04, xAmp);
    if (qrsAge >= qt - 0.04 && qrsAge < rr - 0.02) {
      const rise = clamp((qrsAge - (qt - 0.04)) / 0.08, 0, 1);
      p += vAmp * 0.7 * rise;
    }
    return p;
  }

  let p = mean;
  if (!ctx.afib && !ctx.cannon) {
    p += gauss(qrsAge, aCenter, 0.03, aAmp);
    p += gauss(qrsAge, aCenter - rr, 0.03, aAmp);
  }
  if (ctx.cannon) {
    const pPeriod = 60 / 78;
    const pAge = ((Math.max(0, td) % pPeriod) + pPeriod) % pPeriod;
    const atrialKick = gauss(pAge, 0.09, 0.03, 1);
    const inSystole = qrsAge > 0.04 && qrsAge < qt;
    p += atrialKick * (inSystole ? pulse * 2.6 : pulse * 0.65);
  }
  p -= gauss(qrsAge, xCenter, 0.04, xAmp);
  p += gauss(qrsAge, vCenter, 0.05, vAmp);
  if (!ctx.tamponade) p -= gauss(qrsAge, yCenter, 0.04, yAmp);
  if (ctx.constrict) {
    p += gauss(qrsAge, qt + 0.2, 0.06, 1.1);
  }
  return p;
}

function unfilteredChannel(t: number, ctx: WaveCtx, channel: PacChannel) {
  if (channel === "ra") return raUnfiltered(t, ctx);
  if (channel === "rv") return rvUnfiltered(t, ctx);
  if (channel === "pa") return paUnfiltered(t, ctx);
  return pcwpUnfiltered(t, ctx);
}

function transducerParams(ctx: WaveCtx, channel: PacChannel) {
  if (ctx.overwedge && channel === "pcwp") return { fn: 3.6, zeta: 1.25 };
  if (ctx.stillPa && channel === "pcwp") return { fn: 14, zeta: 0.55 };
  if (channel === "pcwp") return { fn: 16, zeta: 0.64 };
  if (channel === "rv") return { fn: 18, zeta: 0.48 };
  return { fn: 15, zeta: 0.58 };
}

function catheterFling(t: number, ctx: WaveCtx) {
  const period = 9.5;
  const u = ((t + ctx.seed * 0.17) % period + period) % period;
  if (u > 0.11) return 0;
  const env = Math.exp(-u * 28);
  return env * 3.1 * Math.sin(u * 2 * Math.PI * 17);
}

function applyFilter(t: number, ctx: WaveCtx, channel: PacChannel) {
  const { fn, zeta } = transducerParams(ctx, channel);
  const wn = 2 * Math.PI * fn;
  const t0 = Math.max(0, t - FILTER_WARM_SEC);
  let x = unfilteredChannel(t0, ctx, channel);
  let v = 0;
  for (let tau = t0; tau < t; tau += FILTER_DT) {
    const u = unfilteredChannel(tau, ctx, channel);
    const acc = wn * wn * (u - x) - 2 * zeta * wn * v;
    v += FILTER_DT * acc;
    x += FILTER_DT * v;
  }
  return x;
}

function decorate(t: number, ctx: WaveCtx, channel: PacChannel, raw: number) {
  return raw + respiratoryOffset(t, ctx, channel) + noiseAt(t, ctx.seed + channel.length) + catheterFling(t, ctx) * (channel === "rv" ? 1.15 : 0.7);
}

export function sampleAtTime(ctx: WaveCtx, t: number): WaveSample {
  const time = Math.max(0, t);
  const loc = locateBeat(time, ctx);
  const ra = decorate(time, ctx, "ra", applyFilter(time, ctx, "ra"));
  const rv = decorate(time, ctx, "rv", applyFilter(time, ctx, "rv"));
  const pa = decorate(time, ctx, "pa", applyFilter(time, ctx, "pa"));
  const pcwp = decorate(time, ctx, "pcwp", applyFilter(time, ctx, "pcwp"));
  return {
    t: time,
    ecg: ecgAt(time, ctx),
    ra,
    rv,
    pa,
    pcwp,
    phase: loc.phase,
    beatIndex: loc.beatIndex,
    rr: loc.rr,
    qrsAge: loc.qrsAge,
  };
}

export function sampleWindow(ctx: WaveCtx, durationSec: number, samples: number): WaveSample[] {
  const out: WaveSample[] = [];
  const nSamp = Math.max(2, samples);
  for (let i = 0; i < nSamp; i++) {
    const t = (i / (nSamp - 1)) * durationSec;
    out.push(sampleAtTime(ctx, t));
  }
  return out;
}

export function channelValue(sample: WaveSample, channel: PacChannel | "ecg") {
  if (channel === "ecg") return sample.ecg;
  return sample[channel];
}

export function pressureRange(ctx: WaveCtx, channels: PacChannel[]) {
  const vals = channels.flatMap((ch) => {
    if (ch === "ra") return [ctx.ra - 8, ctx.ra + 12];
    if (ch === "rv") return [Math.min(-2, ctx.rvEdp - 6), ctx.rvSys + 10];
    if (ch === "pa") return [ctx.paDias - 8, ctx.paSys + 10];
    return [ctx.pcwp - 8, ctx.pcwp + (ctx.largeV ? 30 : 14)];
  });
  const shared = channels.length > 1;
  const min = Math.min(shared ? -4 : -2, ...vals);
  const max = Math.max(shared ? 30 : 16, ...vals);
  return { min, max };
}

function highFilling(state: RhcState) {
  const f = state.flags;
  const pcwp = n(state.values, "pcwp", 12);
  return !!(
    f.wet ||
    f.cardiogenic ||
    f.hfpef ||
    f.postcapPh ||
    f.cpcPh ||
    f.highOutput ||
    f.occultRevealed ||
    pcwp >= 18
  );
}

function strainPattern(state: RhcState) {
  const f = state.flags;
  return !!(
    f.rvStrain ||
    f.rvInfarct ||
    f.massivePe ||
    f.precapPh ||
    (f.airEmbolus && !f.airCleared)
  );
}

/** Dominant teaching morphology for the live console header and captions. */
export function kindOf(state: RhcState): WaveKind {
  const f = state.flags;
  if (f.notZeroed) return "low";
  if (f.tamponade && !f.drained) return "tamponade";
  if (f.constrict || f.constriction) return "constrict";
  if (f.overwedge) return "overwedge";
  if (f.falseWedge || f.stillPa) return "stillPa";
  if (f.largeV) return "largeV";
  if (f.cannon || f.avDissociation || f.completeHeartBlock) return "cannon";
  if (f.largeA || f.mitralStenosis) return "largeA";
  if (f.afib || f.af) return "afib";
  if (highFilling(state)) return "high";
  if (strainPattern(state)) return "strain";
  return "normal";
}

export function waveCtxFromState(state: RhcState): WaveCtx {
  const v = state.values;
  const f = state.flags;
  const kind = kindOf(state);
  const ra = n(v, "ra", 8);
  const paSys = n(v, "paSys", 28);
  const paDias = n(v, "paDias", 12);
  const pcwp = n(v, "pcwp", 12);
  const rvSys = n(v, "rvSys", paSys);
  const tamponade = !!(f.tamponade && !f.drained);
  const constrict = !!(f.constrict || f.constriction);
  const rvEdp = tamponade || constrict ? Math.max(ra, pcwp, paDias) : ra;
  const afib = !!(f.afib || f.af);
  const raKind: PacKind = f.trSevere ? "largeV" : afib ? "afib" : kind;
  const pcwpKind: PacKind =
    f.overwedge ? "overwedge" : f.falseWedge || f.stillPa ? "stillPa" : f.largeV ? "largeV" : afib ? "afib" : kind;

  return {
    hr: n(v, "hr", 80),
    ra,
    rvSys,
    rvEdp,
    paSys,
    paDias,
    paMean: n(v, "paMean", Math.round((paSys + 2 * paDias) / 3)),
    pcwp,
    kind,
    raKind,
    pcwpKind,
    afib,
    cannon: !!(f.cannon || f.avDissociation || f.completeHeartBlock),
    trSevere: !!f.trSevere,
    largeV: !!f.largeV,
    largeA: !!(f.largeA || f.mitralStenosis || f.hfpef),
    tamponade,
    constrict,
    strain: strainPattern(state) || paSys >= 50,
    overwedge: !!f.overwedge,
    stillPa: !!(f.falseWedge || f.stillPa),
    notZeroed: !!f.notZeroed,
    ventilated: !!(f.ventilated || f.mechanicalVentilation || f.intubated || n(v, "peep", 0) > 0),
    respRate: n(v, "rr", 14),
    seed: 1,
  };
}

const DEMO_NUMBERS: Record<
  PacKind,
  Pick<WaveCtx, "hr" | "ra" | "rvSys" | "rvEdp" | "paSys" | "paDias" | "paMean" | "pcwp">
> = {
  normal: { hr: 72, ra: 7, rvSys: 26, rvEdp: 6, paSys: 26, paDias: 12, paMean: 17, pcwp: 11 },
  high: { hr: 96, ra: 14, rvSys: 48, rvEdp: 14, paSys: 48, paDias: 26, paMean: 34, pcwp: 26 },
  low: { hr: 110, ra: 3, rvSys: 20, rvEdp: 3, paSys: 20, paDias: 8, paMean: 12, pcwp: 4 },
  tamponade: { hr: 118, ra: 18, rvSys: 32, rvEdp: 18, paSys: 32, paDias: 18, paMean: 24, pcwp: 18 },
  constrict: { hr: 88, ra: 18, rvSys: 36, rvEdp: 18, paSys: 38, paDias: 18, paMean: 25, pcwp: 18 },
  largeV: { hr: 108, ra: 14, rvSys: 52, rvEdp: 16, paSys: 52, paDias: 24, paMean: 34, pcwp: 22 },
  largeA: { hr: 78, ra: 12, rvSys: 42, rvEdp: 14, paSys: 44, paDias: 22, paMean: 30, pcwp: 18 },
  cannon: { hr: 46, ra: 12, rvSys: 32, rvEdp: 10, paSys: 32, paDias: 14, paMean: 20, pcwp: 14 },
  afib: { hr: 92, ra: 12, rvSys: 40, rvEdp: 12, paSys: 42, paDias: 20, paMean: 28, pcwp: 16 },
  overwedge: { hr: 84, ra: 10, rvSys: 36, rvEdp: 10, paSys: 36, paDias: 16, paMean: 24, pcwp: 34 },
  stillPa: { hr: 88, ra: 10, rvSys: 36, rvEdp: 10, paSys: 36, paDias: 16, paMean: 24, pcwp: 24 },
  strain: { hr: 112, ra: 16, rvSys: 58, rvEdp: 14, paSys: 58, paDias: 28, paMean: 38, pcwp: 9 },
};

export function demoCtx(kind: PacKind): WaveCtx {
  const nums = DEMO_NUMBERS[kind];
  return {
    ...nums,
    kind,
    raKind: kind === "afib" ? "afib" : kind,
    pcwpKind: kind,
    afib: kind === "afib",
    cannon: kind === "cannon",
    trSevere: false,
    largeV: kind === "largeV",
    largeA: kind === "largeA" || kind === "cannon",
    tamponade: kind === "tamponade",
    constrict: kind === "constrict",
    strain: kind === "strain",
    overwedge: kind === "overwedge",
    stillPa: kind === "stillPa",
    notZeroed: false,
    ventilated: false,
    respRate: 14,
    seed: 2,
  };
}

function unitless(sample: number, mean: number, span: number) {
  return clamp((sample - (mean - span * 0.45)) / span, 0, 1);
}

/** Legacy unitless shapes kept so older callers still resolve. */
export function raShape(t: number, kind: PacKind): number {
  const ctx = demoCtx(kind);
  const s = sampleAtTime(ctx, wrap01(t) * meanRr(ctx.hr) + 1.2);
  return unitless(s.ra, ctx.ra, 16);
}

export function rvShape(t: number, kind: PacKind): number {
  const ctx = demoCtx(kind);
  const s = sampleAtTime(ctx, wrap01(t) * meanRr(ctx.hr) + 1.2);
  return unitless(s.rv, ctx.rvEdp, Math.max(18, ctx.rvSys - ctx.rvEdp));
}

export function paShape(t: number, kind: PacKind): number {
  const ctx = demoCtx(kind);
  const s = sampleAtTime(ctx, wrap01(t) * meanRr(ctx.hr) + 1.2);
  return unitless(s.pa, ctx.paDias, Math.max(14, ctx.paSys - ctx.paDias));
}

export function pcwpShape(t: number, kind: PacKind): number {
  const ctx = demoCtx(kind);
  const s = sampleAtTime(ctx, wrap01(t) * meanRr(ctx.hr) + 1.2);
  return unitless(s.pcwp, ctx.pcwp, ctx.largeV ? 36 : 16);
}

export function shapeFor(channel: PacChannel) {
  if (channel === "ra") return raShape;
  if (channel === "rv") return rvShape;
  if (channel === "pa") return paShape;
  return pcwpShape;
}

export function pathFor(
  channel: PacChannel,
  kind: PacKind,
  cycles: number,
  w: number,
  h: number,
  samples = 220,
): string {
  const fn = shapeFor(channel);
  let d = "";
  for (let i = 0; i <= samples; i++) {
    const x = (i / samples) * w;
    const t = (i / samples) * cycles;
    const y = h - fn(t, kind) * (h - 8) - 4;
    d += i === 0 ? `M ${x.toFixed(1)} ${y.toFixed(1)}` : ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
}

export function waveCaption(kind: WaveKind, state?: RhcState): string {
  if (kind === "tamponade") return "Equalized diastolic plateau. RA y descent blunted.";
  if (kind === "largeV") return "Giant v waves on the wedge — read the tracing, not the mean.";
  if (kind === "overwedge") return "Damped, too-high wedge. Confirm sat / fluoro / morphology.";
  if (kind === "stillPa") return "PCWP channel still looks like PA — dicrotic notch, no a/v.";
  if (kind === "strain") return "Tall PA, low PCWP, RA struggling. RV strain pattern.";
  if (kind === "low") return "Every chamber is impossibly low. Check the zero.";
  if (kind === "afib") return "No P, no a wave, irregular R-R. Read v and y only.";
  if (kind === "high") return "Filling pressures lifted; a/v still honest. Read end-expiration.";
  if (kind === "constrict") return "Deep x and y, square-root RV dip-and-plateau. Not tamponade.";
  if (kind === "cannon") return "Cannon a waves — atrium contracting against a closed AV valve.";
  if (kind === "largeA") return "Large a wave — stiff LV, MS, or nowhere to kick.";
  if (state?.flags.notZeroed) return "Transducer height looks wrong.";
  if (state?.flags.trSevere) return "RA looks ventricularized — giant v / TR. PA catheter still in PA.";
  return "Pick a chamber. RA a/x/v/y, RV, PA with notch, PCWP a/v. Read end-expiration.";
}

export function marksForSampleWindow(samples: WaveSample[], channel: PacChannel, ctx: WaveCtx): WaveMarks {
  if (samples.length < 8) return {};
  const last = samples[samples.length - 1];
  const rr = last.rr;
  const window = samples.filter((s) => s.t >= last.t - rr * 1.05);
  if (window.length < 6) return {};
  const pick = (score: (s: WaveSample) => number, better: (a: number, b: number) => boolean) => {
    let best = window[0];
    for (const s of window) {
      if (better(score(s), score(best))) best = s;
    }
    return best.t;
  };
  const val = (s: WaveSample) => channelValue(s, channel);
  if (channel === "rv") {
    return {
      sys: pick(val, (a, b) => a > b),
      edp: pick((s) => (s.qrsAge < 0.05 ? val(s) : 1e9), (a, b) => a < b),
    };
  }
  if (channel === "pa" || (channel === "pcwp" && ctx.stillPa)) {
    const sysT = pick(val, (a, b) => a > b);
    const after = window.filter((s) => s.t > sysT);
    const notch = after.length
      ? after.reduce((best, s) => (val(s) < val(best) ? s : best), after[0]).t
      : sysT;
    return {
      sys: sysT,
      notch,
      dias: pick((s) => (s.qrsAge < 0.04 ? val(s) : 1e9), (a, b) => a < b),
    };
  }
  if (ctx.overwedge && channel === "pcwp") return {};
  const qt = qtSec(ctx.hr);
  const pr = prSec(ctx.hr);
  const aWin = window.filter((s) => s.qrsAge > s.rr - pr - 0.02 || s.qrsAge < 0.03);
  const vWin = window.filter((s) => s.qrsAge > qt - 0.04 && s.qrsAge < qt + 0.12);
  const xWin = window.filter((s) => s.qrsAge > 0.08 && s.qrsAge < 0.24);
  const yWin = window.filter((s) => s.qrsAge > qt + 0.04 && s.qrsAge < qt + 0.2);
  const maxT = (arr: WaveSample[]) =>
    arr.length ? arr.reduce((b, s) => (val(s) > val(b) ? s : b), arr[0]).t : undefined;
  const minT = (arr: WaveSample[]) =>
    arr.length ? arr.reduce((b, s) => (val(s) < val(b) ? s : b), arr[0]).t : undefined;
  return {
    a: ctx.afib ? undefined : maxT(aWin),
    x: minT(xWin),
    v: maxT(vWin),
    y: minT(yWin),
  };
}
