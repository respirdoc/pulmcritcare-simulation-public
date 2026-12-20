import { useEffect, useRef } from "react";
import {
  inEraseGap,
  sampleAtTime,
  SWEEP_GAP,
  SWEEP_WINDOW_SEC,
  type EcmoWaveCtx,
} from "@/lib/sim";

const GROUND = "#0f1419";
const GRID = "#2a3340";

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

type Lane = "abp" | "cvp" | "pven" | "flow";

const LANE_META: Record<Lane, { label: string; color: string; unit: string }> = {
  abp: { label: "ABP", color: "#f87171", unit: "mmHg" },
  cvp: { label: "CVP", color: "#57a0be", unit: "mmHg" },
  pven: { label: "Pven", color: "#f5d76e", unit: "mmHg" },
  flow: { label: "Pump flow", color: "#4ade80", unit: "L/min" },
};

function rangeFor(lane: Lane, ctx: EcmoWaveCtx) {
  if (lane === "abp") {
    return { min: Math.min(20, ctx.aoDias - 12), max: Math.max(140, ctx.aoSys + 16) };
  }
  if (lane === "cvp") {
    return { min: Math.min(-2, ctx.cvp - 6), max: Math.max(24, ctx.cvp + 8) };
  }
  if (lane === "pven") {
    return { min: Math.min(-120, ctx.pven - 18), max: Math.max(8, ctx.pven + 16) };
  }
  return { min: 0, max: Math.max(6.2, ctx.flow + 1.4) };
}

export function LiveEcmoWaves({
  ctx,
  lanes,
  tall,
  ariaLabel,
}: {
  ctx: EcmoWaveCtx;
  lanes: Lane[];
  tall?: boolean;
  ariaLabel: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;
  const lanesRef = useRef(lanes);
  lanesRef.current = lanes;

  useEffect(() => {
    const canvas = canvasRef.current;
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
    const buf: Record<Lane, Float32Array> = {
      abp: new Float32Array(0),
      cvp: new Float32Array(0),
      pven: new Float32Array(0),
      flow: new Float32Array(0),
    };
    let filled = new Uint8Array(0);
    let written = 0;
    let liveT = 0;
    let lastNow: number | null = null;

    const writeCol = (col: number, c: EcmoWaveCtx, t: number) => {
      const s = sampleAtTime(c, t);
      buf.abp[col] = s.abp;
      buf.cvp[col] = s.cvp;
      buf.pven[col] = s.pven;
      buf.flow[col] = s.flow;
      filled[col] = 1;
    };

    const resetBuffer = (nextCols: number, c: EcmoWaveCtx, nowSec: number) => {
      cols = nextCols;
      buf.abp = new Float32Array(cols);
      buf.cvp = new Float32Array(cols);
      buf.pven = new Float32Array(cols);
      buf.flow = new Float32Array(cols);
      filled = new Uint8Array(cols);
      liveT = nowSec;
      written = cols;
      for (let i = 0; i < cols; i++) {
        const t = liveT - ((cols - 1 - i) / cols) * SWEEP_WINDOW_SEC;
        writeCol(i, c, t);
      }
    };

    const paint = (nowSec: number) => {
      const c = ctxRef.current;
      const shown = lanesRef.current;
      const { w, h, recW } = sizeCanvas(canvas);
      g.fillStyle = GROUND;
      g.fillRect(0, 0, w, h);

      const scale = Math.max(1.1, w / Math.max(recW, 1));
      const steps = Math.min(640, Math.max(200, Math.floor(w * 0.75)));
      if (cols !== steps) resetBuffer(steps, c, nowSec);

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
      const band = h / Math.max(1, shown.length);

      shown.forEach((lane, b) => {
        const y0 = b * band;
        const y1 = y0 + band;
        const r = rangeFor(lane, c);
        const span = Math.max(0.01, r.max - r.min);
        const toY = (val: number) => y1 - 5 * scale - ((val - r.min) / span) * (band - 10 * scale);
        const meta = LANE_META[lane];

        g.strokeStyle = GRID;
        g.lineWidth = 0.8 * scale;
        g.beginPath();
        const zeroY = toY(lane === "flow" ? 0 : 0);
        if (zeroY > y0 && zeroY < y1) {
          g.moveTo(0, zeroY);
          g.lineTo(w, zeroY);
        }
        g.stroke();

        if (b > 0) {
          g.beginPath();
          g.moveTo(0, y0);
          g.lineTo(w, y0);
          g.stroke();
        }

        g.fillStyle = "#8b97a8";
        g.font = `${Math.max(9, 10 * scale)}px IBM Plex Mono, monospace`;
        g.fillText(`${meta.label}  ${Math.round(r.max)}`, 4 * scale, y0 + 12 * scale);
        g.fillText(`${Math.round(r.min)}`, 4 * scale, y1 - 4 * scale);

        g.save();
        g.beginPath();
        g.strokeStyle = meta.color;
        g.shadowColor = meta.color;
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
  }, [tall]);

  return (
    <canvas
      ref={canvasRef}
      className={tall ? "h-44 w-full sm:h-52" : "h-28 w-full"}
      role="img"
      aria-label={ariaLabel}
      data-ecmo-sweep="stationary"
    />
  );
}
