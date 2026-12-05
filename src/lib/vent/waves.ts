import type { VentMode, VentState, WaveKind } from "./types";

export interface WaveCtx {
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
}

export interface WaveSample {
  t: number;
  paw: number;
  flow: number;
  vol: number;
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function wrap01(t: number) {
  return ((t % 1) + 1) % 1;
}

export function modeOf(state: VentState): VentMode {
  const t = state.text.mode;
  if (t === "PC" || t === "PSV" || t === "SIMV" || t === "VC") return t;
  return "VC";
}

export function waveCtxFromState(state: VentState): WaveCtx {
  const v = state.values;
  const f = state.flags;
  return {
    mode: modeOf(state),
    peep: v.peep ?? 5,
    pip: v.pip ?? 22,
    pplat: v.pplat ?? 18,
    autoPeep: v.autoPeep ?? 0,
    vt: v.vtExhaled ?? v.vt ?? 420,
    rr: v.totalRr ?? v.rr ?? 16,
    flowLpm: v.flowLpm ?? 60,
    ti: v.ti ?? 0.9,
    leakFrac: v.leakFrac ?? 0,
    flowStarve: !!f.flowStarve,
    doubleTrigger: !!f.doubleTrigger,
    autoTrigger: !!f.autoTrigger,
    missedTrigger: !!f.missedTrigger,
    reverseTrigger: !!f.reverseTrigger,
    cardiogenic: !!f.cardiogenic || !!f.autoTrigger,
    overdistend: !!f.overdistend || (v.drivingP ?? 0) > 18,
    highRaw: !!f.secretions || !!f.bronchospasm || (v.raw ?? 10) > 18,
  };
}

export function kindFromState(state: VentState): WaveKind {
  const f = state.flags;
  const v = state.values;
  if (f.bpf && !f.chestTube) return "bpf";
  if ((f.leak || f.circuitLeak) && !f.cuffFixed && !f.circuitFixed) return "leak";
  if (f.doubleTrigger) return "double_trigger";
  if (f.reverseTrigger) return "reverse_trigger";
  if (f.autoTrigger) return "auto_trigger";
  if (f.missedTrigger) return "missed_trigger";
  if (f.flowStarve) return "flow_starve";
  if ((v.autoPeep ?? 0) > 4 || f.autoPeep) return "autopeep";
  if (f.overdistend) return "beaking";
  if (f.secretions || f.bronchospasm) return "high_raw";
  if (f.ards || f.acs || f.pneumo || (f.mh && !f.dantrolene)) return "low_crs";
  if (f.cardiogenic) return "cardiogenic";
  const mode = modeOf(state);
  if (mode === "PC") return "pc_normal";
  if (mode === "PSV") return "psv_normal";
  return "vc_normal";
}

export function demoCtx(kind: WaveKind): WaveCtx {
  const base: WaveCtx = {
    mode: "VC",
    peep: 5,
    pip: 22,
    pplat: 18,
    autoPeep: 0,
    vt: 420,
    rr: 16,
    flowLpm: 60,
    ti: 0.9,
    leakFrac: 0,
    flowStarve: false,
    doubleTrigger: false,
    autoTrigger: false,
    missedTrigger: false,
    reverseTrigger: false,
    cardiogenic: false,
    overdistend: false,
    highRaw: false,
  };
  switch (kind) {
    case "pc_normal":
      return { ...base, mode: "PC", pip: 20, pplat: 20 };
    case "psv_normal":
      return { ...base, mode: "PSV", pip: 16, pplat: 14, rr: 18 };
    case "high_raw":
      return { ...base, pip: 42, pplat: 18, highRaw: true, flowLpm: 50 };
    case "low_crs":
      return { ...base, pip: 38, pplat: 34, peep: 12 };
    case "autopeep":
      return { ...base, autoPeep: 10, pip: 28, pplat: 22, rr: 24, ti: 0.8, highRaw: true };
    case "leak":
      return { ...base, leakFrac: 0.38, vt: 260 };
    case "flow_starve":
      return { ...base, flowStarve: true, flowLpm: 35, pip: 18 };
    case "double_trigger":
      return { ...base, doubleTrigger: true, ti: 0.55, pip: 30 };
    case "auto_trigger":
      return { ...base, autoTrigger: true, cardiogenic: true, rr: 28 };
    case "missed_trigger":
      return { ...base, missedTrigger: true, autoPeep: 8, highRaw: true };
    case "reverse_trigger":
      return { ...base, reverseTrigger: true, mode: "VC" };
    case "beaking":
      return { ...base, overdistend: true, pip: 40, pplat: 36, vt: 700, peep: 8 };
    case "cardiogenic":
      return { ...base, cardiogenic: true, mode: "PSV" };
    case "bpf":
      return { ...base, leakFrac: 0.55, vt: 180, peep: 12 };
    default:
      return base;
  }
}

function cycleSec(ctx: WaveCtx) {
  return 60 / Math.max(6, ctx.rr);
}

function tiFrac(ctx: WaveCtx) {
  const T = cycleSec(ctx);
  return clamp(ctx.ti / T, 0.18, 0.55);
}

function expTau(ctx: WaveCtx) {
  return ctx.highRaw ? 0.42 : 0.18;
}

/**
 * Sample one breath-normalized time u ∈ [0,1] → Paw (cmH2O), flow (L/s), vol (mL).
 * Extra asynchrony events are overlaid in sampleBreaths().
 */
function samplePhase(u: number, ctx: WaveCtx): { paw: number; flow: number; vol: number } {
  const tInsp = tiFrac(ctx);
  const peepTot = ctx.peep + ctx.autoPeep * 0.35;
  const pip = ctx.pip;
  const pplat = ctx.pplat;
  const vt = Math.max(80, ctx.vt);
  const peakFlow = ctx.mode === "VC" ? ctx.flowLpm / 60 : (pip - peepTot) / 12;
  const tau = expTau(ctx);
  const leak = clamp(ctx.leakFrac, 0, 0.85);

  let paw = peepTot;
  let flow = 0;
  let vol = 0;

  if (u < tInsp) {
    const x = u / tInsp;
    if (ctx.mode === "VC") {
      flow = peakFlow;
      vol = vt * x;
      const resistive = pip - pplat;
      paw = peepTot + resistive + (pplat - peepTot) * x;
      if (ctx.flowStarve) {
        paw -= Math.sin(x * Math.PI) * 9;
      }
    } else {
      // PC / PSV — square pressure, decelerating flow
      const rise = ctx.mode === "PSV" ? clamp(x / 0.18, 0, 1) : clamp(x / 0.08, 0, 1);
      paw = peepTot + (pip - peepTot) * rise;
      flow = peakFlow * Math.exp(-x / 0.35);
      vol = vt * (1 - Math.exp(-x / 0.32));
      if (ctx.mode === "PSV") {
        paw -= (1 - x) * 1.4;
      }
    }
  } else {
    const y = (u - tInsp) / Math.max(0.05, 1 - tInsp);
    const trapped = ctx.autoPeep > 3;
    const expRemain = trapped ? clamp(ctx.autoPeep / 18, 0.12, 0.45) : 0.02 * leak;
    vol = vt * (1 - leak) * Math.exp(-y / tau) + vt * leak * 0.55 + vt * expRemain * (1 - y * 0.3);
    flow = -peakFlow * 0.85 * Math.exp(-y / tau);
    if (trapped) flow = Math.min(flow, -0.08);
    paw = peepTot + (pplat - peepTot) * Math.exp(-y / 0.12);
    if (ctx.cardiogenic) {
      flow += Math.sin(u * Math.PI * 8) * 0.07;
      paw += Math.sin(u * Math.PI * 8) * 0.6;
    }
  }

  if (ctx.overdistend && u < tInsp && u / tInsp > 0.7) {
    paw += (u / tInsp - 0.7) * 18;
  }

  return { paw, flow, vol };
}

function missedEffort(u: number): number {
  // Small negative Paw / flow blip in mid-expiration that does not trigger.
  const c = 0.62;
  const d = (u - c) / 0.035;
  return Math.exp(-d * d);
}

function reverseEffort(u: number, tInsp: number): number {
  const c = tInsp + 0.08;
  const d = (u - c) / 0.045;
  return Math.exp(-d * d);
}

/** Sample one point at cycle-normalized time (can be > 1). */
export function sampleAt(ctx: WaveCtx, tCycles: number): { paw: number; flow: number; vol: number } {
  const cycle = Math.floor(tCycles);
  let u = wrap01(tCycles);
  const tInsp = tiFrac(ctx);

  // Double-trigger: a second inspiration jammed into late inspiration / early expiration
  // on even cycles.
  if (ctx.doubleTrigger && cycle % 2 === 0 && u > tInsp * 0.72 && u < tInsp * 0.72 + tInsp * 0.7) {
    u = ((u - tInsp * 0.72) / (tInsp * 0.7)) * tInsp;
  }

  // Auto-trigger: extra short breaths inserted in the second half of odd cycles.
  if (ctx.autoTrigger && cycle % 2 === 1 && u > 0.45 && u < 0.45 + tInsp * 0.85) {
    u = ((u - 0.45) / (tInsp * 0.85)) * tInsp;
  }

  let { paw, flow, vol } = samplePhase(u, ctx);

  if (ctx.missedTrigger) {
    const e = missedEffort(wrap01(tCycles));
    paw -= e * 4.5;
    flow -= e * 0.22;
  }
  if (ctx.reverseTrigger) {
    const e = reverseEffort(wrap01(tCycles), tInsp);
    paw -= e * 5;
    flow += e * 0.35;
    if (e > 0.5 && wrap01(tCycles) > tInsp) {
      const stacked = samplePhase(((wrap01(tCycles) - tInsp) / 0.4) * tInsp, ctx);
      paw = Math.max(paw, stacked.paw * 0.85);
      vol += stacked.vol * 0.35;
    }
  }

  return { paw, flow, vol };
}

export function sampleAtTime(ctx: WaveCtx, tSec: number): { paw: number; flow: number; vol: number } {
  return sampleAt(ctx, tSec / cycleSec(ctx));
}

export function sampleBreaths(ctx: WaveCtx, cycles = 2.4, n = 240): WaveSample[] {
  const T = cycleSec(ctx);
  const out: WaveSample[] = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * cycles;
    const s = sampleAt(ctx, t);
    out.push({ t: t * T, paw: s.paw, flow: s.flow, vol: s.vol });
  }
  return out;
}

export function toPath(
  samples: WaveSample[],
  key: "paw" | "flow" | "vol",
  w: number,
  h: number,
  yMin: number,
  yMax: number,
): string {
  const span = Math.max(0.01, yMax - yMin);
  let d = "";
  for (let i = 0; i < samples.length; i++) {
    const x = (i / (samples.length - 1)) * w;
    const y = h - ((samples[i][key] - yMin) / span) * (h - 6) - 3;
    d += i === 0 ? `M ${x.toFixed(1)} ${y.toFixed(1)}` : ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
}

export function rangeFor(samples: WaveSample[], key: "paw" | "flow" | "vol"): { min: number; max: number } {
  let min = Infinity;
  let max = -Infinity;
  for (const s of samples) {
    min = Math.min(min, s[key]);
    max = Math.max(max, s[key]);
  }
  if (key === "flow") {
    const m = Math.max(0.4, Math.max(Math.abs(min), Math.abs(max)));
    return { min: -m * 1.15, max: m * 1.15 };
  }
  if (key === "paw") return { min: Math.min(-2, min - 2), max: max + 4 };
  return { min: Math.min(0, min), max: max * 1.08 + 20 };
}

export function pvLoopPath(ctx: WaveCtx, w: number, h: number): string {
  const samples = sampleBreaths({ ...ctx, doubleTrigger: false, autoTrigger: false }, 1, 80);
  const vMax = Math.max(...samples.map((s) => s.vol), 1);
  const pMin = Math.min(...samples.map((s) => s.paw), 0);
  const pMax = Math.max(...samples.map((s) => s.paw), 1);
  let d = "";
  for (let i = 0; i < samples.length; i++) {
    const x = (samples[i].vol / vMax) * (w - 8) + 4;
    const y = h - ((samples[i].paw - pMin) / Math.max(1, pMax - pMin)) * (h - 8) - 4;
    d += i === 0 ? `M ${x.toFixed(1)} ${y.toFixed(1)}` : ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d + " Z";
}

export function fvLoopPath(ctx: WaveCtx, w: number, h: number): string {
  const samples = sampleBreaths({ ...ctx, doubleTrigger: false, autoTrigger: false }, 1, 80);
  const vMax = Math.max(...samples.map((s) => s.vol), 1);
  const fAbs = Math.max(...samples.map((s) => Math.abs(s.flow)), 0.4);
  let d = "";
  for (let i = 0; i < samples.length; i++) {
    const x = (samples[i].vol / vMax) * (w - 8) + 4;
    const y = h / 2 - (samples[i].flow / fAbs) * (h / 2 - 4);
    d += i === 0 ? `M ${x.toFixed(1)} ${y.toFixed(1)}` : ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
}

export function waveCaption(kind: WaveKind): string {
  switch (kind) {
    case "vc_normal":
      return "VC: square inspiratory flow, rising Paw. Inspiratory hold would show Pplat below PIP.";
    case "pc_normal":
      return "PC: square Paw, decelerating flow. Volume is the dependent variable.";
    case "psv_normal":
      return "PS/CPAP: patient-triggered, flow-cycled. Variable VT and rate.";
    case "high_raw":
      return "High resistance: PIP much higher than Pplat. Expiratory flow is slow and scooped.";
    case "low_crs":
      return "Low compliance: PIP and Pplat both high. The PV loop is steep.";
    case "autopeep":
      return "Auto-PEEP: expiratory flow never returns to zero before the next breath.";
    case "leak":
      return "Leak: expired volume < inspired. Volume-time does not return to baseline; FV loop does not close.";
    case "flow_starve":
      return "Flow starvation: concave / scooped inspiratory Paw — the patient is sucking against a closed flow.";
    case "double_trigger":
      return "Double triggering: a second breath stacked on the first. Look for a second flow pulse with no full expiration.";
    case "auto_trigger":
      return "Auto-triggering: extra breaths without a real effort — water, leak, or cardiogenic oscillations.";
    case "missed_trigger":
      return "Ineffective effort: small negative Paw/flow blips that do not trigger. Often auto-PEEP.";
    case "reverse_trigger":
      return "Reverse trigger: a machine breath entrains a patient effort, which may stack a second cycle.";
    case "beaking":
      return "Overdistension: “beaking” on the PV loop — volume is going into a stiff lung.";
    case "cardiogenic":
      return "Cardiogenic oscillations on expiratory flow. If they auto-trigger, desensitize the trigger.";
    case "bpf":
      return "Bronchopleural fistula: large continuous leak. Inspired VT far exceeds expired; PEEP is hard to hold.";
  }
}
