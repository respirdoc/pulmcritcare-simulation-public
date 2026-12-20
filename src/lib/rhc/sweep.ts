/** Bedside-monitor sweep helpers. The trace stays put; the cursor is the writing head. */

export const SWEEP_WINDOW_SEC = 8;
export const SWEEP_GAP = 0.03;

function wrapSweep(x: number) {
  return ((x % 1) + 1) % 1;
}

/** Cursor position in 0..1 for a continuous write head. */
export function cursorNorm(writtenCols: number, cols: number) {
  if (cols <= 0) return 0;
  return wrapSweep(writtenCols / cols);
}

/** Columns immediately ahead of the cursor are erased before the old sweep. */
export function inEraseGap(col: number, cursorCol: number, cols: number, gapCols: number) {
  if (cols <= 0 || gapCols <= 0) return false;
  const ahead = (col - cursorCol + cols) % cols;
  return ahead > 0 && ahead <= gapCols;
}

/**
 * Age of the sample that belongs at xNorm when the writing head is at cursor.
 * Age 0 is the live sample under the cursor.
 */
export function sweepAgeSec(xNorm: number, cursor: number, windowSec = SWEEP_WINDOW_SEC) {
  return wrapSweep(cursor - xNorm) * windowSec;
}
