import { useEffect, useRef } from "react";
import {
  inEraseGap,
  SWEEP_GAP,
  SWEEP_WINDOW_SEC,
  type AicMetrics,
} from "@/lib/impella";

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
  return { w, h, recW: rec.width || w };
}

export function ImpellaSweep({
  metrics,
  yMin,
  yMax,
  traces,
  glow = 6,
}: {
  metrics: AicMetrics;
  yMin: number;
  yMax: number;
  traces: { color: string; fn: (t: number, m: AicMetrics) => number; width: number }[];
  glow?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const mRef = useRef(metrics);
  mRef.current = metrics;
  const tracesRef = useRef(traces);
  tracesRef.current = traces;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const g = canvas.getContext("2d");
    if (!g) return;
    let raf = 0;
    let visible = true;
    const reduce = prefersReduce();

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
    let bufs: Float32Array[] = [];
    let filled = new Uint8Array(0);
    let written = 0;
    let liveT = 0;
    let lastNow: number | null = null;

    const writeCol = (col: number, m: AicMetrics, t: number) => {
      const list = tracesRef.current;
      for (let k = 0; k < list.length; k++) {
        bufs[k]![col] = list[k]!.fn(t, m);
      }
      filled[col] = 1;
    };

    const resetBuffer = (nextCols: number, m: AicMetrics, nowSec: number) => {
      cols = nextCols;
      const n = Math.max(1, tracesRef.current.length);
      bufs = Array.from({ length: n }, () => new Float32Array(cols));
      filled = new Uint8Array(cols);
      liveT = nowSec;
      written = cols;
      for (let i = 0; i < cols; i++) {
        const t = liveT - ((cols - 1 - i) / cols) * SWEEP_WINDOW_SEC;
        writeCol(i, m, t);
      }
    };

    const paint = (nowSec: number) => {
      const m = mRef.current;
      const list = tracesRef.current;
      const { w, h, recW } = sizeCanvas(canvas);
      g.fillStyle = "#000000";
      g.fillRect(0, 0, w, h);

      const steps = Math.min(720, Math.max(200, Math.floor(w * 0.75)));
      if (cols !== steps || bufs.length !== list.length) resetBuffer(steps, m, nowSec);

      if (lastNow == null) lastNow = nowSec;
      let dt = Math.max(0, nowSec - lastNow);
      lastNow = nowSec;
      if (dt > SWEEP_WINDOW_SEC) {
        resetBuffer(steps, m, nowSec);
        dt = 0;
      }
      liveT += dt;

      if (!reduce) {
        const target = written + (dt / SWEEP_WINDOW_SEC) * cols;
        while (written < target) {
          written += 1;
          const col = (written - 1) % cols;
          const remain = target - written;
          writeCol(col, m, liveT - remain * (SWEEP_WINDOW_SEC / cols));
        }
      }

      const cursorCol = reduce ? cols - 1 : Math.max(0, written - 1) % cols;
      const sweep = reduce ? 0.92 : cursorCol / Math.max(1, cols - 1);
      const gapCols = Math.max(2, Math.round(SWEEP_GAP * cols));
      const range = Math.max(0.01, yMax - yMin);
      const toY = (val: number) => {
        const u = (val - yMin) / range;
        return h - u * (h - 4) - 2;
      };
      const scale = Math.max(1.1, w / Math.max(recW, 1));

      for (let k = 0; k < list.length; k++) {
        const tr = list[k]!;
        g.save();
        g.beginPath();
        g.strokeStyle = tr.color;
        g.shadowColor = tr.color;
        g.shadowBlur = glow * scale;
        g.lineWidth = tr.width * scale;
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
          const y = toY(bufs[k]![i] ?? 0);
          if (!started) {
            g.moveTo(x, y);
            started = true;
          } else {
            g.lineTo(x, y);
          }
        }
        g.stroke();
        g.restore();
      }

      if (!reduce) {
        g.strokeStyle = "rgba(244,246,248,0.45)";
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
  }, [yMin, yMax, glow]);

  return (
    <canvas
      ref={ref}
      className="block h-full w-full"
      data-impella-sweep="stationary"
    />
  );
}
