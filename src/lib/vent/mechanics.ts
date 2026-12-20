/**
 * Time-stepped respiratory-mechanics engine.
 *
 * Each step integrates flow into volume and solves the equation of motion
 * Paw = V/C + R(V̇)·V̇ + PEEP − Pmus, with viscoelastic stress relaxation,
 * Rohrer resistance, expiratory flow limitation, valve lag, and patient effort.
 */

import type { VentMode } from "./types";

export interface MechanicsCtx {
  mode: VentMode;
  peep: number;
  pip: number;
  pplat: number;
  autoPeep: number;
  vt: number;
  rr: number;
  flowLpm: number;
  ti: number;
  leakFrac: number;
  flowStarve: boolean;
  doubleTrigger: boolean;
  autoTrigger: boolean;
  missedTrigger: boolean;
  reverseTrigger: boolean;
  cardiogenic: boolean;
  overdistend: boolean;
  highRaw: boolean;
  copd: boolean;
  secretions: boolean;
  inspHold: boolean;
  expHold: boolean;
  paralyzed: boolean;
  crs: number;
  raw: number;
  hr: number;
  trigger: number;
  pc: number;
  ps: number;
}

export interface MechSample {
  t: number;
  paw: number;
  flow: number;
  vol: number;
}

const DT = 0.002;
const WARMUP_BREATHS = 4;
const CACHE_SEC = 120;

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function hash32(n: number) {
  let x = n | 0;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function jitter(seed: number, amp: number) {
  return (hash32(seed) * 2 - 1) * amp;
}

function isObstructive(ctx: MechanicsCtx) {
  return ctx.copd || ctx.highRaw || ctx.secretions || ctx.autoPeep > 3 || ctx.raw > 18;
}

function cyclePeriod(ctx: MechanicsCtx, breath: number) {
  const rr = Math.max(6, ctx.rr) * (1 + jitter(breath * 17 + 3, 0.016));
  return 60 / rr;
}

function complianceOf(ctx: MechanicsCtx) {
  if (ctx.crs > 8) return ctx.crs;
  const drive = Math.max(4, ctx.pplat - ctx.peep - Math.max(0, ctx.autoPeep));
  return clamp(ctx.vt / drive, 12, 80);
}

function resistanceOf(ctx: MechanicsCtx) {
  if (ctx.raw > 2) return ctx.raw;
  const flow = Math.max(0.25, ctx.flowLpm / 60);
  return clamp((ctx.pip - ctx.pplat) / flow, 4, 40);
}

function pressureAbovePeep(ctx: MechanicsCtx) {
  if (ctx.mode === "PSV") return Math.max(3, (ctx.ps || 8) + 5);
  if (ctx.mode === "PC") return Math.max(4, ctx.pc || ctx.pip - ctx.peep);
  return Math.max(4, ctx.pip - ctx.peep);
}

/** Neural Pmus (cmH2O). Negative = inspiratory effort. */
function pmusCurve(t: number, neuralTi: number, pmax: number) {
  if (t < 0 || pmax <= 0) return 0;
  const rise = Math.min(0.2, neuralTi * 0.35);
  if (t < rise) {
    const x = t / rise;
    return -pmax * x * x * (3 - 2 * x);
  }
  if (t < neuralTi) {
    const x = (t - rise) / Math.max(0.04, neuralTi - rise);
    return -pmax * (1 - 0.12 * x);
  }
  const tail = t - neuralTi;
  if (tail < 0.32) return -pmax * 0.88 * Math.exp(-tail / 0.08);
  return 0;
}

interface Effort {
  t0: number;
  neuralTi: number;
  pmax: number;
}

interface Lung {
  v1: number;
  v2: number;
  flow: number;
  paw: number;
  pvent: number;
}

type Phase = "insp" | "inspHold" | "exp" | "expHold";

interface BreathMem {
  phase: Phase;
  phaseT: number;
  breath: number;
  cycleStart: number;
  lastTriggerT: number;
  stacked: boolean;
  peakInspFlow: number;
  efforts: Effort[];
  inspiredMl: number;
  deliveredMl: number;
  shownVol: number;
  lastCycleOffT: number;
}

function vol(lung: Lung) {
  return lung.v1 + lung.v2;
}

function palvFast(lung: Lung, peep: number, c1: number) {
  return peep + lung.v1 / Math.max(4, c1);
}

function rohrer(r1: number, r2: number, flow: number) {
  return r1 + r2 * Math.abs(flow);
}

function lag(current: number, target: number, dt: number, tau: number) {
  return current + (target - current) * (1 - Math.exp(-dt / Math.max(0.006, tau)));
}

function leakLs(ctx: MechanicsCtx, paw: number) {
  if (ctx.leakFrac <= 0.01) return 0;
  // Conductance sized so a typical leak dumps ~leakFrac of VT over the breath, not the whole lung.
  return ctx.leakFrac * 0.028 * Math.max(0, paw - 1);
}

function cardiac(ctx: MechanicsCtx, t: number) {
  if (!ctx.cardiogenic && !ctx.autoTrigger) return { p: 0, f: 0 };
  const hr = ctx.hr > 30 ? ctx.hr : 92;
  const w = (2 * Math.PI * hr * t) / 60;
  const fAmp = ctx.autoTrigger ? 0.048 : 0.022;
  const pAmp = ctx.autoTrigger ? 0.42 : 0.22;
  return { p: Math.sin(w) * pAmp, f: Math.sin(w + 0.35) * fAmp };
}

function flutter(ctx: MechanicsCtx, t: number, flow: number) {
  if (!ctx.secretions) return 0;
  const saw = ((t * 19) % 1) * 2 - 1;
  return saw * 0.038 * (0.35 + Math.abs(flow));
}

function noise(t: number, seed: number, amp: number) {
  return jitter(Math.floor(t * 80) + seed, 1) * amp;
}

function effortsFor(ctx: MechanicsCtx, breath: number, t0: number, T: number, ti: number): Effort[] {
  const out: Effort[] = [];
  const passive = ctx.paralyzed;
  if (ctx.mode === "PSV" && !passive) {
    out.push({
      t0: t0 + jitter(breath * 9, 0.025),
      neuralTi: 0.92 * (1 + jitter(breath * 11, 0.05)),
      pmax: 7.2 * (1 + jitter(breath * 13, 0.06)),
    });
  }
  if (!passive && ctx.flowStarve) {
    out.push({ t0: t0 + 0.03, neuralTi: Math.max(0.45, ti - 0.04), pmax: 11.5 });
  }
  if (!passive && ctx.doubleTrigger) {
    out.push({ t0: t0 + 0.02, neuralTi: ti + 0.42, pmax: 9.2 });
  }
  if (!passive && ctx.reverseTrigger) {
    out.push({ t0: t0 + ti * 0.36, neuralTi: 0.62, pmax: 8.2 });
  }
  if (!passive && ctx.mode === "SIMV") {
    out.push({ t0: t0 + ti + Math.max(0.4, (T - ti) * 0.42), neuralTi: 0.82, pmax: 6.4 });
  }
  if (ctx.missedTrigger) {
    const te = Math.max(0.4, T - ti);
    out.push({
      t0: t0 + ti + te * 0.4,
      neuralTi: 0.36,
      pmax: Math.max(2.8, ctx.autoPeep * 0.45 + 2.2),
    });
  }
  return out;
}

function pmusNow(efforts: Effort[], t: number) {
  let p = 0;
  for (const e of efforts) p += pmusCurve(t - e.t0, e.neuralTi, e.pmax);
  return p;
}

function effortOn(efforts: Effort[], t: number) {
  return efforts.some((e) => t >= e.t0 && t <= e.t0 + e.neuralTi + 0.18);
}

function riseShape(t: number, tau: number) {
  const zeta = 0.68;
  const wn = 1 / Math.max(0.018, tau);
  const wd = wn * Math.sqrt(Math.max(0.05, 1 - zeta * zeta));
  const env = Math.exp(-zeta * wn * t);
  return 1 - env * (Math.cos(wd * t) + ((zeta * wn) / wd) * Math.sin(wd * t));
}

function expFlowCap(ctx: MechanicsCtx, vMl: number, c: number) {
  const vL = Math.max(0.015, vMl / 1000);
  if (!isObstructive(ctx)) return 2.4;
  // Effort-independent envelope: brief peak at high volume, then a collapsing scooped tail.
  const open = ctx.copd ? 0.07 : 0.12;
  const slope = ctx.copd ? 4.2 : 4.6;
  return open + slope * Math.pow(vL, 2.15) * (c / 32);
}

function startInsp(mem: BreathMem, t: number, stacked: boolean) {
  mem.phase = "insp";
  mem.phaseT = 0;
  mem.lastTriggerT = t;
  mem.stacked = stacked;
  mem.peakInspFlow = 0.12;
  mem.inspiredMl = 0;
  if (!stacked) mem.shownVol = 0;
}

function endInsp(mem: BreathMem, ctx: MechanicsCtx, t: number) {
  mem.lastCycleOffT = t;
  if (ctx.inspHold) {
    mem.phase = "inspHold";
    mem.phaseT = 0;
    return;
  }
  mem.phase = "exp";
  mem.phaseT = 0;
}

export function simulateTrace(
  ctx: MechanicsCtx,
  durationSec: number,
  opts?: { dt?: number; warmupBreaths?: number },
): MechSample[] {
  const dt = opts?.dt ?? DT;
  const warmup = opts?.warmupBreaths ?? WARMUP_BREATHS;
  const c = complianceOf(ctx);
  const rBase = resistanceOf(ctx);
  const obst = isObstructive(ctx);
  const r1i = rBase * 0.7;
  const r1e = rBase * (obst ? 1.7 + ctx.autoPeep * 0.05 : 1.05);
  const r2 = obst ? 5.8 : 2.1;
  const c1 = c * 0.62;
  const c2 = c * 0.5;
  const rve = obst ? 52 : 40;
  const tauFlow = 0.03;
  const tauPaw = ctx.mode === "PSV" ? 0.05 : 0.034;

  const lung: Lung = { v1: 0, v2: 0, flow: 0, paw: ctx.peep, pvent: ctx.peep };
  if (ctx.autoPeep > 0.4) {
    const trap = ctx.autoPeep * c;
    lung.v1 = trap * 0.8;
    lung.v2 = trap * 0.2;
    lung.paw = ctx.peep + ctx.autoPeep * 0.15;
  }

  const mem: BreathMem = {
    phase: "exp",
    phaseT: 0.4,
    breath: 0,
    cycleStart: 0,
    lastTriggerT: -10,
    stacked: false,
    peakInspFlow: 0.3,
    efforts: [],
    inspiredMl: 0,
    deliveredMl: 0,
    shownVol: 0,
    lastCycleOffT: -10,
  };

  const samples: MechSample[] = [];
  const tWarm = warmup * cyclePeriod(ctx, 0);
  const tEnd = tWarm + durationSec;
  let t = 0;
  let T = cyclePeriod(ctx, 0);
  let tiSet = clamp(ctx.ti, 0.35, 2.2);
  mem.efforts = effortsFor(ctx, 0, 0, T, tiSet);
  const seed = Math.floor(ctx.vt + ctx.rr * 11 + ctx.raw * 3);

  while (t <= tEnd + dt) {
    T = cyclePeriod(ctx, mem.breath);
    tiSet = clamp(ctx.ti * (1 + jitter(mem.breath * 5 + 1, 0.018)), 0.35, 2.2);
    const pmus = pmusNow(mem.efforts, t);
    const beat = cardiac(ctx, t);
    const pressureSupport =
      ctx.mode === "PSV" || (ctx.mode === "SIMV" && mem.stacked);
    const pressureControl = ctx.mode === "PC" || pressureSupport;

    // ----- cycling -----
    if (mem.phase === "insp") {
      if (pressureSupport) {
        mem.peakInspFlow = Math.max(mem.peakInspFlow, lung.flow);
        const minTi = 0.26;
        const maxTi = obst ? 2.05 : 1.55;
        const flowCycle =
          mem.phaseT >= minTi &&
          mem.peakInspFlow > 0.18 &&
          lung.flow <= mem.peakInspFlow * 0.25;
        if (flowCycle || mem.phaseT >= maxTi) endInsp(mem, ctx, t);
      } else if (mem.phaseT >= tiSet) {
        endInsp(mem, ctx, t);
      }
    } else if (mem.phase === "inspHold") {
      if (mem.phaseT >= 1.65) {
        mem.phase = "exp";
        mem.phaseT = 0;
      }
    } else if (mem.phase === "expHold") {
      if (mem.phaseT >= 1.55) {
        mem.phase = "exp";
        mem.phaseT = 0;
      }
    } else {
      if (ctx.expHold) {
        const te = Math.max(0.32, T - tiSet);
        if (mem.phaseT >= te * 0.78) {
          mem.phase = "expHold";
          mem.phaseT = 0;
        }
      }

      const refractory = ctx.doubleTrigger || ctx.reverseTrigger ? 0.1 : 0.38;
      const rested = t - mem.lastTriggerT > 0.22 && t - mem.lastCycleOffT > refractory;
      const load = Math.max(0, vol(lung) / c);
      const beatLoad = -pmus > load * 0.5 + Math.max(0.6, ctx.trigger * 0.28);
      const trigFlow = Math.max(0.02, ctx.trigger / 60);

      if (mem.phase === "exp" && rested) {
        if (
          ctx.mode === "PSV" &&
          !ctx.paralyzed &&
          effortOn(mem.efforts, t) &&
          (beatLoad || lung.flow > trigFlow || lung.paw < ctx.peep - Math.max(0.8, ctx.trigger * 0.45))
        ) {
          startInsp(mem, t, false);
        } else if (ctx.doubleTrigger && !mem.stacked && -pmus > 3.4 && mem.phaseT < 0.48) {
          startInsp(mem, t, true);
        } else if (ctx.reverseTrigger && !mem.stacked && -pmus > 4.2 && mem.phaseT < 0.62) {
          startInsp(mem, t, true);
        } else if (
          ctx.autoTrigger &&
          mem.phaseT > 0.32 &&
          mem.phaseT < Math.max(0.5, T - tiSet - 0.2)
        ) {
          const pulse = Math.sin(((2 * Math.PI * (ctx.hr > 30 ? ctx.hr : 92)) / 60) * t);
          if (pulse > 0.94 && ctx.trigger <= 3.4 && beat.f > trigFlow * 0.6) {
            startInsp(mem, t, true);
          }
        } else if (ctx.mode === "SIMV" && !ctx.paralyzed && effortOn(mem.efforts, t) && beatLoad) {
          startInsp(mem, t, true);
        }
      }

      if (mem.phase === "exp" && ctx.mode !== "PSV" && t - mem.cycleStart >= T) {
        mem.breath += 1;
        mem.cycleStart = t;
        T = cyclePeriod(ctx, mem.breath);
        mem.efforts = effortsFor(ctx, mem.breath, t, T, tiSet);
        startInsp(mem, t, false);
      } else if (mem.phase === "exp" && ctx.mode === "PSV" && t - mem.cycleStart >= T) {
        mem.breath += 1;
        mem.cycleStart = t;
        T = cyclePeriod(ctx, mem.breath);
        if (!ctx.paralyzed) mem.efforts = effortsFor(ctx, mem.breath, t, T, tiSet);
      }
    }

    // ----- ventilator command -----
    const holding = mem.phase === "inspHold" || mem.phase === "expHold";
    const inspiring = mem.phase === "insp";
    let flowCmd = lung.flow;

    if (holding) {
      flowCmd = lag(lung.flow, 0, dt, 0.016);
      lung.pvent = lag(lung.pvent, palvFast(lung, ctx.peep, c1) - pmus, dt, 0.02);
    } else if (inspiring && !pressureControl) {
      const fromVt = ctx.vt / 1000 / Math.max(0.35, tiSet);
      const fromKnob = ctx.flowLpm > 8 ? ctx.flowLpm / 60 : fromVt;
      const setF = Math.max(0.22, 0.35 * fromKnob + 0.65 * fromVt) * (1 + jitter(mem.breath * 21, 0.02));
      const rise = clamp(mem.phaseT / 0.05, 0, 1);
      const remain = tiSet - mem.phaseT;
      const fall = remain < 0.055 ? clamp(remain / 0.055, 0, 1) : 1;
      flowCmd = lag(lung.flow, setF * rise * fall, dt, tauFlow);
      mem.peakInspFlow = Math.max(mem.peakInspFlow, flowCmd);
    } else if (inspiring && pressureControl) {
      const above = pressureAbovePeep(ctx);
      const shaped = clamp(riseShape(mem.phaseT, tauPaw), 0, 1.07);
      const targetP = ctx.peep + above * shaped;
      lung.pvent = lag(lung.pvent, targetP, dt, 0.014);
      const p1 = palvFast(lung, ctx.peep, c1);
      const r = rohrer(r1i, r2, Math.max(0.04, lung.flow));
      const desired = (lung.pvent - p1 - pmus) / Math.max(3, r);
      flowCmd = lag(lung.flow, clamp(desired, -0.15, 2.1), dt, tauFlow);
      mem.peakInspFlow = Math.max(mem.peakInspFlow, flowCmd);
    } else {
      lung.pvent = lag(lung.pvent, ctx.peep, dt, 0.026);
      const p1 = palvFast(lung, ctx.peep, c1);
      const r = rohrer(r1e, r2, lung.flow);
      let desired = (lung.pvent - p1 - pmus) / Math.max(3.2, r);
        if (desired > 0.08) desired = 0.08;
      if (obst && mem.phaseT > 0.09) {
        const cap = expFlowCap(ctx, vol(lung), c);
        if (-desired > cap) desired = -cap;
      } else if (obst && desired < -1.55) {
        desired = -1.55;
      }
      flowCmd = lag(lung.flow, desired, dt, tauFlow);
    }

    // ----- lung step -----
    const leak = leakLs(ctx, lung.paw);
    let flow = flowCmd;
    if (!inspiring && !holding && obst && mem.phaseT > 0.09 && flow < 0) {
      const cap = expFlowCap(ctx, vol(lung), c);
      if (-flow > cap) flow = -cap;
    }

    const p1 = palvFast(lung, ctx.peep, c1);
    const p2 = ctx.peep + lung.v2 / Math.max(3, c2);
    const flowVe = (p1 - p2) / Math.max(2, rve);
    lung.v1 += (flow - leak) * dt * 1000 - flowVe * dt * 1000;
    lung.v2 += flowVe * dt * 1000;
    if (lung.v1 < -30) lung.v1 = -30;
    if (lung.v2 < -8) lung.v2 = -8;
    lung.flow = flow;

    const r = flow >= 0 ? rohrer(r1i, r2, flow) : rohrer(r1e, r2, flow);
    let paw = palvFast(lung, ctx.peep, c1) + r * flow + pmus;
    if (holding) {
      paw = palvFast(lung, ctx.peep, c1) + pmus;
    }
    if (ctx.overdistend && inspiring) {
      const extra = Math.max(0, vol(lung) - ctx.vt * 0.7);
      paw += (extra / Math.max(8, c)) * 0.5;
    }
    paw += beat.p;
    paw -= leak * 6;
    lung.paw = paw;

    let flowOut = flow + beat.f + flutter(ctx, t, flow);
    if (holding) flowOut = beat.f * 0.25;
    paw += noise(t, seed, 0.045);
    flowOut += noise(t, seed + 5, 0.006);

    if (inspiring && flow > 0) mem.inspiredMl += flow * dt * 1000;
    if (ctx.leakFrac > 0.02) {
      // Airway-integrated volume: leak leaves a residual instead of returning to baseline.
      mem.shownVol += (flow - leak * 0.15) * dt * 1000;
      if (mem.shownVol < 0) mem.shownVol = 0;
    } else {
      mem.shownVol = Math.max(0, vol(lung));
    }

    if (t >= tWarm - 1e-9) {
      samples.push({
        t: t - tWarm,
        paw,
        flow: flowOut,
        vol: Math.max(0, mem.shownVol),
      });
    }

    mem.phaseT += dt;
    t += dt;
  }

  return samples;
}

function fingerprint(ctx: MechanicsCtx) {
  return [
    ctx.mode,
    ctx.peep.toFixed(2),
    ctx.pip.toFixed(2),
    ctx.pplat.toFixed(2),
    ctx.autoPeep.toFixed(2),
    ctx.vt.toFixed(1),
    ctx.rr.toFixed(2),
    ctx.flowLpm.toFixed(1),
    ctx.ti.toFixed(3),
    ctx.leakFrac.toFixed(3),
    ctx.crs.toFixed(1),
    ctx.raw.toFixed(1),
    ctx.hr.toFixed(1),
    ctx.trigger.toFixed(2),
    ctx.pc.toFixed(1),
    ctx.ps.toFixed(1),
    +ctx.flowStarve,
    +ctx.doubleTrigger,
    +ctx.autoTrigger,
    +ctx.missedTrigger,
    +ctx.reverseTrigger,
    +ctx.cardiogenic,
    +ctx.overdistend,
    +ctx.highRaw,
    +ctx.copd,
    +ctx.secretions,
    +ctx.inspHold,
    +ctx.expHold,
    +ctx.paralyzed,
  ].join("|");
}

let cache: { key: string; dt: number; samples: MechSample[] } | null = null;

function ensureCache(ctx: MechanicsCtx) {
  const key = fingerprint(ctx);
  if (cache && cache.key === key) return cache;
  cache = {
    key,
    dt: DT,
    samples: simulateTrace(ctx, CACHE_SEC, { dt: DT, warmupBreaths: WARMUP_BREATHS }),
  };
  return cache;
}

export function invalidateMechanicsCache() {
  cache = null;
}

export function sampleMechanicsAt(ctx: MechanicsCtx, tSec: number): MechSample {
  const c = ensureCache(ctx);
  const span = Math.max(c.dt, (c.samples.length - 1) * c.dt);
  let t = tSec % span;
  if (t < 0) t += span;
  const i = clamp(t / c.dt, 0, c.samples.length - 1);
  const i0 = Math.floor(i);
  const i1 = Math.min(c.samples.length - 1, i0 + 1);
  const f = i - i0;
  const a = c.samples[i0]!;
  const b = c.samples[i1]!;
  return {
    t: tSec,
    paw: a.paw + (b.paw - a.paw) * f,
    flow: a.flow + (b.flow - a.flow) * f,
    vol: a.vol + (b.vol - a.vol) * f,
  };
}

export function mechanicsBreaths(ctx: MechanicsCtx, cycles: number, n: number): MechSample[] {
  const T = 60 / Math.max(6, ctx.rr);
  const duration = Math.max(T, cycles * T);
  const raw = simulateTrace(ctx, duration + 0.08, { dt: DT, warmupBreaths: WARMUP_BREATHS });
  const out: MechSample[] = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * cycles * T;
    const idx = clamp(t / DT, 0, raw.length - 1);
    const i0 = Math.floor(idx);
    const i1 = Math.min(raw.length - 1, i0 + 1);
    const f = idx - i0;
    const a = raw[i0] ?? raw[raw.length - 1]!;
    const b = raw[i1] ?? a;
    out.push({
      t,
      paw: a.paw + (b.paw - a.paw) * f,
      flow: a.flow + (b.flow - a.flow) * f,
      vol: a.vol + (b.vol - a.vol) * f,
    });
  }
  return out;
}

export function defaultMechanicsFields(): Pick<
  MechanicsCtx,
  | "copd"
  | "secretions"
  | "inspHold"
  | "expHold"
  | "paralyzed"
  | "crs"
  | "raw"
  | "hr"
  | "trigger"
  | "pc"
  | "ps"
> {
  return {
    copd: false,
    secretions: false,
    inspHold: false,
    expHold: false,
    paralyzed: false,
    crs: 48,
    raw: 10,
    hr: 92,
    trigger: 2,
    pc: 15,
    ps: 8,
  };
}
