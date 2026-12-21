import { useEffect, useRef } from "react";
import {
  inEraseGap,
  labelCtxKey,
  labelX,
  pressureRange,
  refreshLaneLabels,
  sampleAtTime,
  SWEEP_GAP,
  SWEEP_WINDOW_SEC,
  type AnchoredWaveLabel,
  type PacChannel,
  type WaveCtx,
  type WaveSample,
} from "@/lib/rhc";

const ECG = "#3ddc97";
const GROUND_CATH = "#07090c";
const GRID_CATH = "#243041";
const GROUND_CONSOLE = "#0f1419";
const GRID_CONSOLE = "#2a3340";

const CATH_COLOR: Record<PacChannel | "ecg", string> = {
  ecg: ECG,
  ra: "#5ec8e6",
  rv: "#e7eef6",
  pa: "#f5d76e",
  pcwp: "#3ddc97",
};

const CONSOLE_COLOR: Record<PacChannel | "ecg", string> = {
  ecg: "#4ade80",
  ra: "#57a0be",
  rv: "#8fc5d8",
  pa: "#f87171",
  pcwp: "#fbbf24",
};

function prefersReduce() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function sizeCanvas(canvas: HTMLCanvasElement) {
  const rec = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(1, Math.floor(rec.width * dpr));
  const h = Math.max(1, Math.floor(rec.height * dpr));
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  return { w, h, recW: rec.width || w, recH: rec.height || h };
}

type Lane = PacChannel | "ecg";

export function LiveRhCWaves({
  ctx,
  channels,
  tall,
  theme = "cath",
  showMarks = false,
  ariaLabel,
}: {
  ctx: WaveCtx;
  channels: Lane[];
  tall?: boolean;
  theme?: "cath" | "console";
  showMarks?: boolean;
  ariaLabel: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;
  const channelsRef = useRef(channels);
  channelsRef.current = channels;
  const marksRef = useRef(showMarks);
  marksRef.current = showMarks;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const g = canvas.getContext("2d");
    if (!g) return;
    let raf = 0;
    let visible = true;
    const reduce = prefersReduce();
    const ground = theme === "cath" ? GROUND_CATH : GROUND_CONSOLE;
    const grid = theme === "cath" ? GRID_CATH : GRID_CONSOLE;
    const colors = theme === "cath" ? CATH_COLOR : CONSOLE_COLOR;

    const ro = new ResizeObserver(() => sizeCanvas(canvas));
    ro.observe(canvas);
    sizeCanvas(canvas);

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry?.isIntersecting ?? false;
      },
      { rootMargin: "80px" },
    );
    io.observe(canvas);

    let cols = 0;
    const buf: Record<Lane, Float32Array> = {
      ecg: new Float32Array(0),
      ra: new Float32Array(0),
      rv: new Float32Array(0),
      pa: new Float32Array(0),
      pcwp: new Float32Array(0),
    };
    let filled = new Uint8Array(0);
    let colTimes = new Float64Array(0);
    let samplesByCol: (WaveSample | null)[] = [];
    let written = 0;
    let liveT = 0;
    let lastNow: number | null = null;
    let lastLabelKey = "";
    let lastLaneKey = "";
    const labelsByLane: Record<PacChannel, AnchoredWaveLabel[]> = {
      ra: [],
      rv: [],
      pa: [],
      pcwp: [],
    };

    const clearLabels = () => {
      labelsByLane.ra = [];
      labelsByLane.rv = [];
      labelsByLane.pa = [];
      labelsByLane.pcwp = [];
    };

    const writeCol = (col: number, c: WaveCtx, t: number) => {
      const s = sampleAtTime(c, t);
      buf.ecg[col] = s.ecg;
      buf.ra[col] = s.ra;
      buf.rv[col] = s.rv;
      buf.pa[col] = s.pa;
      buf.pcwp[col] = s.pcwp;
      filled[col] = 1;
      colTimes[col] = s.t;
      samplesByCol[col] = s;
    };

    const resetBuffer = (nextCols: number, c: WaveCtx, nowSec: number) => {
      cols = nextCols;
      buf.ecg = new Float32Array(cols);
      buf.ra = new Float32Array(cols);
      buf.rv = new Float32Array(cols);
      buf.pa = new Float32Array(cols);
      buf.pcwp = new Float32Array(cols);
      filled = new Uint8Array(cols);
      colTimes = new Float64Array(cols);
      samplesByCol = Array.from({ length: cols }, () => null);
      // Keep the prefilled window on non-negative sample times so the stationary
      // trace is a real 8 s history instead of a clamped t=0 plateau.
      liveT = Math.max(nowSec, SWEEP_WINDOW_SEC);
      written = cols;
      clearLabels();
      for (let i = 0; i < cols; i++) {
        const t = liveT - ((cols - 1 - i) / cols) * SWEEP_WINDOW_SEC;
        writeCol(i, c, t);
      }
    };

    const paint = (nowSec: number) => {
      const c = ctxRef.current;
      const lanes = channelsRef.current;
      const { w, h, recW } = sizeCanvas(canvas);
      g.fillStyle = ground;
      g.fillRect(0, 0, w, h);

      const scale = Math.max(1.1, w / Math.max(recW, 1));
      const steps = Math.min(640, Math.max(200, Math.floor(w * 0.75)));
      if (cols !== steps) resetBuffer(steps, c, nowSec);

      const labelKey = labelCtxKey(c);
      const laneKey = lanes.join(",");
      if (labelKey !== lastLabelKey || laneKey !== lastLaneKey) {
        clearLabels();
        lastLabelKey = labelKey;
        lastLaneKey = laneKey;
      }

      if (lastNow == null) lastNow = nowSec;
      let dt = Math.max(0, nowSec - lastNow);
      lastNow = nowSec;
      if (dt > SWEEP_WINDOW_SEC) {
        resetBuffer(steps, c, nowSec);
        dt = 0;
      }
      liveT += dt;

      if (!reduce) {
        const target = written + (dt / SWEEP_WINDOW_SEC) * cols;
        while (written < target) {
          written += 1;
          const col = (written - 1) % cols;
          const remain = target - written;
          writeCol(col, c, liveT - remain * (SWEEP_WINDOW_SEC / cols));
        }
      }

      const cursorCol = reduce ? cols - 1 : Math.max(0, written - 1) % cols;
      const sweep = reduce ? 0.92 : cursorCol / Math.max(1, cols - 1);
      const gapCols = Math.max(2, Math.round(SWEEP_GAP * cols));
      const maxDeltaSec = (SWEEP_WINDOW_SEC / Math.max(1, cols)) * 1.6;

      const pressureLanes = lanes.filter((id): id is PacChannel => id !== "ecg");
      const shared = pressureLanes.length > 1;
      const sharedRange = pressureRange(c, pressureLanes.length ? pressureLanes : ["pa"]);

      const band = h / Math.max(1, lanes.length);
      lanes.forEach((lane, b) => {
        const y0 = b * band;
        const y1 = y0 + band;
        const isEcg = lane === "ecg";
        const r = isEcg
          ? { min: -0.45, max: 1.35 }
          : shared
            ? sharedRange
            : pressureRange(c, [lane]);
        const span = Math.max(0.01, r.max - r.min);
        const toY = (val: number) => y1 - 5 * scale - ((val - r.min) / span) * (band - 10 * scale);

        g.strokeStyle = grid;
        g.lineWidth = 0.8 * scale;
        g.beginPath();
        if (!isEcg) {
          const zeroY = toY(0);
          if (zeroY > y0 && zeroY < y1) {
            g.moveTo(0, zeroY);
            g.lineTo(w, zeroY);
          }
          const mid = (r.min + r.max) / 2;
          g.moveTo(0, toY(mid));
          g.lineTo(w, toY(mid));
        } else {
          g.moveTo(0, (y0 + y1) / 2);
          g.lineTo(w, (y0 + y1) / 2);
        }
        g.stroke();

        if (b > 0) {
          g.beginPath();
          g.moveTo(0, y0);
          g.lineTo(w, y0);
          g.stroke();
        }

        if (!isEcg) {
          g.fillStyle = theme === "cath" ? "#8b97a8" : "#5c6778";
          g.font = `${Math.max(9, 10 * scale)}px IBM Plex Mono, monospace`;
          g.fillText(`${Math.round(r.max)}`, 4 * scale, y0 + 12 * scale);
          g.fillText(`${Math.round(r.min)}`, 4 * scale, y1 - 4 * scale);
        }

        g.save();
        g.beginPath();
        g.strokeStyle = colors[lane];
        g.shadowColor = colors[lane];
        g.shadowBlur = 5 * scale;
        g.lineWidth = (tall ? 2.1 : 1.7) * scale;
        g.lineJoin = "round";
        g.lineCap = "round";
        let started = false;
        for (let i = 0; i < cols; i++) {
          const skip = !reduce && (filled[i] === 0 || inEraseGap(i, cursorCol, cols, gapCols));
          if (skip) {
            started = false;
            continue;
          }
          const x = (i / Math.max(1, cols - 1)) * w;
          const y = toY(buf[lane][i] ?? 0);
          if (!started) {
            g.moveTo(x, y);
            started = true;
          } else {
            g.lineTo(x, y);
          }
        }
        g.stroke();
        g.restore();

        if (marksRef.current && !isEcg) {
          labelsByLane[lane] = refreshLaneLabels({
            existing: labelsByLane[lane],
            lane,
            ctx: c,
            samplesByCol,
            colTimes,
            filled,
            cursorCol,
            cols,
            gapCols,
            width: w,
            minSpacingPx: 22 * scale,
            maxDeltaSec,
            reduceMotion: reduce,
          });
          g.fillStyle = "#8b97a8";
          g.font = `${Math.max(10, 11 * scale)}px IBM Plex Mono, monospace`;
          g.textAlign = "center";
          for (const label of labelsByLane[lane]) {
            const x = labelX(label.col, cols, w);
            const y = toY(buf[lane][label.col] ?? 0);
            const ty =
              label.align === "peak"
                ? Math.max(y0 + 12 * scale, y - 8 * scale)
                : Math.min(y1 - 4 * scale, y + 14 * scale);
            g.fillText(label.text, x, ty);
          }
          g.textAlign = "left";
        }
      });

      if (!reduce) {
        g.strokeStyle = "rgba(232,237,244,0.45)";
        g.lineWidth = 1.2 * scale;
        g.beginPath();
        g.moveTo(sweep * w, 0);
        g.lineTo(sweep * w, h);
        g.stroke();
      }
    };

    const loop = (ts: number) => {
      if (visible) paint(ts / 1000);
      raf = requestAnimationFrame(loop);
    };

    if (reduce) paint(0);
    else raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, [tall, theme]);

  return (
    <canvas
      ref={canvasRef}
      className={tall ? "h-44 w-full sm:h-56" : "h-24 w-full"}
      role="img"
      aria-label={ariaLabel}
      data-rhc-sweep="stationary"
    />
  );
}
