/** Stationary RHC wave-label anchoring. Labels sit on sweep columns, not the cursor. */

import { inEraseGap } from "./sweep";
import type { PacChannel, WaveCtx, WaveMarks, WaveSample } from "./waves";
import { marksForSampleWindow } from "./waves";

export type LabelAlign = "peak" | "trough";

export interface AnchoredWaveLabel {
  lane: PacChannel;
  text: string;
  col: number;
  t: number;
  align: LabelAlign;
}

export interface MarkSpec {
  text: string;
  t: number | undefined;
  align: LabelAlign;
}

/** Pixel x of a sweep column. Independent of the live writing-head position. */
export function labelX(col: number, cols: number, width: number) {
  if (cols <= 1) return 0;
  return (col / (cols - 1)) * width;
}

export function markSpecsForLane(marks: WaveMarks, ctx: WaveCtx): MarkSpec[] {
  return [
    { text: "a", t: marks.a, align: "peak" },
    { text: "c", t: marks.c, align: "peak" },
    { text: "x", t: marks.x, align: "trough" },
    { text: "v", t: marks.v, align: "peak" },
    { text: ctx.tamponade ? "y∅" : "y", t: marks.y, align: "trough" },
    { text: "sys", t: marks.sys, align: "peak" },
    { text: "notch", t: marks.notch, align: "trough" },
    { text: "dias", t: marks.dias, align: "trough" },
    { text: "EDP", t: marks.edp, align: "trough" },
  ];
}

export function nearestColForTime(
  colTimes: ArrayLike<number>,
  filled: ArrayLike<number>,
  cols: number,
  t: number,
  maxDeltaSec: number,
): number | null {
  let best = -1;
  let bestDelta = Infinity;
  for (let i = 0; i < cols; i++) {
    if (!filled[i]) continue;
    const delta = Math.abs((colTimes[i] ?? 0) - t);
    if (delta < bestDelta) {
      bestDelta = delta;
      best = i;
    }
  }
  if (best < 0 || bestDelta > maxDeltaSec) return null;
  return best;
}

export function labelSurvivesSweep(opts: {
  col: number;
  t: number;
  colTimes: ArrayLike<number>;
  filled: ArrayLike<number>;
  cursorCol: number;
  cols: number;
  gapCols: number;
  reduceMotion?: boolean;
  timeEps?: number;
}): boolean {
  const { col, t, colTimes, filled, cursorCol, cols, gapCols, reduceMotion = false } = opts;
  if (col < 0 || col >= cols) return false;
  if (!filled[col]) return false;
  const eps = opts.timeEps ?? 1e-4;
  if (Math.abs((colTimes[col] ?? 0) - t) > eps) return false;
  if (!reduceMotion && inEraseGap(col, cursorCol, cols, gapCols)) return false;
  return true;
}

export function dropClearedLabels(
  labels: AnchoredWaveLabel[],
  opts: {
    colTimes: ArrayLike<number>;
    filled: ArrayLike<number>;
    cursorCol: number;
    cols: number;
    gapCols: number;
    reduceMotion?: boolean;
    timeEps?: number;
  },
): AnchoredWaveLabel[] {
  return labels.filter((label) =>
    labelSurvivesSweep({
      col: label.col,
      t: label.t,
      ...opts,
    }),
  );
}

/** Oldest → newest samples still on the stationary sweep, skipping the erase gap. */
export function visibleSweepSamples(opts: {
  samplesByCol: ArrayLike<WaveSample | null | undefined>;
  filled: ArrayLike<number>;
  cursorCol: number;
  cols: number;
  gapCols: number;
  reduceMotion?: boolean;
}): WaveSample[] {
  const { samplesByCol, filled, cursorCol, cols, gapCols, reduceMotion = false } = opts;
  if (cols <= 0) return [];
  const out: WaveSample[] = [];
  if (reduceMotion) {
    for (let i = 0; i < cols; i++) {
      const sample = samplesByCol[i];
      if (filled[i] && sample) out.push(sample);
    }
    return out;
  }
  const visible = Math.max(0, cols - gapCols);
  const oldest = (cursorCol + gapCols + 1) % cols;
  for (let n = 0; n < visible; n++) {
    const i = (oldest + n) % cols;
    const sample = samplesByCol[i];
    if (filled[i] && sample) out.push(sample);
  }
  return out;
}

export function stampMarksAtColumns(opts: {
  lane: PacChannel;
  marks: WaveMarks;
  ctx: WaveCtx;
  colTimes: ArrayLike<number>;
  filled: ArrayLike<number>;
  cursorCol: number;
  cols: number;
  gapCols: number;
  width: number;
  minSpacingPx: number;
  maxDeltaSec: number;
  reduceMotion?: boolean;
}): AnchoredWaveLabel[] {
  const placed: AnchoredWaveLabel[] = [];
  const placedX: number[] = [];
  for (const spec of markSpecsForLane(opts.marks, opts.ctx)) {
    if (spec.t == null) continue;
    const col = nearestColForTime(opts.colTimes, opts.filled, opts.cols, spec.t, opts.maxDeltaSec);
    if (col == null) continue;
    if (
      !labelSurvivesSweep({
        col,
        t: opts.colTimes[col] ?? spec.t,
        colTimes: opts.colTimes,
        filled: opts.filled,
        cursorCol: opts.cursorCol,
        cols: opts.cols,
        gapCols: opts.gapCols,
        reduceMotion: opts.reduceMotion,
      })
    ) {
      continue;
    }
    const x = labelX(col, opts.cols, opts.width);
    if (placedX.some((px) => Math.abs(px - x) < opts.minSpacingPx)) continue;
    placedX.push(x);
    placed.push({
      lane: opts.lane,
      text: spec.text,
      col,
      t: opts.colTimes[col] ?? spec.t,
      align: spec.align,
    });
  }
  return placed;
}

/**
 * Keep already-stamped labels while they remain on the sweep.
 * Only pick a new representative cycle after the previous labels are erased.
 */
export function refreshLaneLabels(opts: {
  existing: AnchoredWaveLabel[];
  lane: PacChannel;
  ctx: WaveCtx;
  samplesByCol: ArrayLike<WaveSample | null | undefined>;
  colTimes: ArrayLike<number>;
  filled: ArrayLike<number>;
  cursorCol: number;
  cols: number;
  gapCols: number;
  width: number;
  minSpacingPx: number;
  maxDeltaSec: number;
  reduceMotion?: boolean;
}): AnchoredWaveLabel[] {
  const kept = dropClearedLabels(opts.existing, opts);
  if (kept.length > 0) return kept;
  const samples = visibleSweepSamples(opts);
  if (samples.length < 8) return [];
  const marks = marksForSampleWindow(samples, opts.lane, opts.ctx);
  return stampMarksAtColumns({ ...opts, marks });
}

export function labelCtxKey(ctx: WaveCtx) {
  return [
    ctx.kind,
    ctx.raKind,
    ctx.pcwpKind,
    ctx.afib,
    ctx.cannon,
    ctx.trSevere,
    ctx.largeV,
    ctx.largeA,
    ctx.tamponade,
    ctx.constrict,
    ctx.strain,
    ctx.overwedge,
    ctx.stillPa,
  ].join("|");
}
