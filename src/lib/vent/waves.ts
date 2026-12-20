import type { VentMode, VentState, WaveKind } from "./types";
import {
  defaultMechanicsFields,
  mechanicsBreaths,
  sampleMechanicsAt,
  type MechanicsCtx,
} from "./mechanics";

export type WaveCtx = MechanicsCtx;

export interface WaveSample {
  t: number;
  paw: number;
  flow: number;
  vol: number;
}

export function modeOf(state: VentState): VentMode {
  const t = state.text.mode;
  if (t === "PC" || t === "PSV" || t === "SIMV" || t === "VC") return t;
  return "VC";
}

export function waveCtxFromState(state: VentState): WaveCtx {
  const v = state.values;
  const f = state.flags;
  const highRaw = !!f.secretions || !!f.bronchospasm || !!f.copd || (v.raw ?? 10) > 18;
  return {
    mode: modeOf(state),
    peep: v.peep ?? 5,
    pip: v.pip ?? 22,
    pplat: v.pplat ?? 18,
    autoPeep: v.autoPeep ?? 0,
    vt: v.vt ?? v.vtExhaled ?? 420,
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
    highRaw,
    copd: !!f.copd,
    secretions: !!f.secretions && !f.suctioned,
    inspHold: !!f.inspHold,
    expHold: !!f.expHold,
    paralyzed: !!f.paralyzed,
    crs: v.crs ?? 48,
    raw: v.raw ?? 10,
    hr: v.hr ?? 92,
    trigger: v.trigger ?? 2,
    pc: v.pc ?? 15,
    ps: v.ps ?? 8,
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
  if (f.secretions || f.bronchospasm || f.copd) return "high_raw";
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
    flowLpm: 28,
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
    ...defaultMechanicsFields(),
  };
  switch (kind) {
    case "pc_normal":
      return { ...base, mode: "PC", pip: 20, pplat: 20, pc: 15 };
    case "psv_normal":
      return { ...base, mode: "PSV", pip: 16, pplat: 14, rr: 18, ps: 8 };
    case "high_raw":
      return { ...base, pip: 42, pplat: 18, highRaw: true, flowLpm: 28, raw: 28, secretions: true };
    case "low_crs":
      return { ...base, pip: 38, pplat: 34, peep: 12, crs: 22 };
    case "autopeep":
      return {
        ...base,
        autoPeep: 10,
        pip: 28,
        pplat: 22,
        rr: 24,
        ti: 0.8,
        flowLpm: 32,
        highRaw: true,
        copd: true,
        raw: 24,
        crs: 42,
      };
    case "leak":
      return { ...base, leakFrac: 0.38, vt: 420, flowLpm: 28 };
    case "flow_starve":
      return { ...base, flowStarve: true, flowLpm: 28, pip: 18 };
    case "double_trigger":
      return { ...base, doubleTrigger: true, ti: 0.55, pip: 30, flowLpm: 46 };
    case "auto_trigger":
      return { ...base, autoTrigger: true, cardiogenic: true, rr: 28, trigger: 1 };
    case "missed_trigger":
      return { ...base, missedTrigger: true, autoPeep: 8, highRaw: true, copd: true, raw: 22 };
    case "reverse_trigger":
      return { ...base, reverseTrigger: true, mode: "VC" };
    case "beaking":
      return { ...base, overdistend: true, pip: 40, pplat: 36, vt: 700, peep: 8, crs: 28 };
    case "cardiogenic":
      return { ...base, cardiogenic: true, mode: "PSV", hr: 96, ps: 8 };
    case "bpf":
      return { ...base, leakFrac: 0.55, vt: 420, peep: 12, flowLpm: 28 };
    default:
      return base;
  }
}

function cycleSec(ctx: WaveCtx) {
  return 60 / Math.max(6, ctx.rr);
}

/** Sample one point at cycle-normalized time (can be > 1). */
export function sampleAt(ctx: WaveCtx, tCycles: number): { paw: number; flow: number; vol: number } {
  return sampleAtTime(ctx, tCycles * cycleSec(ctx));
}

export function sampleAtTime(ctx: WaveCtx, tSec: number): { paw: number; flow: number; vol: number } {
  const s = sampleMechanicsAt(ctx, tSec);
  return { paw: s.paw, flow: s.flow, vol: s.vol };
}

export function sampleBreaths(ctx: WaveCtx, cycles = 2.4, n = 240): WaveSample[] {
  return mechanicsBreaths(ctx, cycles, n);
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
    return { min: -m * 1.18, max: m * 1.18 };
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
