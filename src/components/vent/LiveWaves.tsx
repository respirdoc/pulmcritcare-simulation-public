import { useEffect, useRef } from "react";
import { fvLoopPath, pvLoopPath, sampleAtTime, sampleBreaths, type WaveCtx, type WaveKind } from "@/lib/vent";

const PAW = "#ffe14a";
const FLOW = "#7dff6b";
const VOL = "#f2f2f2";
const GROUND = "#161616";
const GRID = "#3a3a3a";
const WINDOW_SEC = 10;
const GAP = 0.03;

function pawRange(ctx: WaveCtx) {
  return { min: Math.min(-2, ctx.peep - 4), max: Math.max(ctx.pip + 8, 32) };
}

function flowRange(ctx: WaveCtx) {
  const peak = Math.max(0.45, ctx.flowLpm / 60);
  const m = peak * 1.35;
  return { min: -m, max: m };
}

function volRange(ctx: WaveCtx) {
  return { min: 0, max: Math.max(ctx.vt * 1.18, 220) };
}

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

export function LiveScalars({
  ctx,
  pip,
  pplat,
  vtExhaled,
  kind,
}: {
  ctx: WaveCtx;
  pip: number;
  pplat: number;
  vtExhaled: number;
  kind: WaveKind;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;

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

    const traces: { key: "paw" | "flow" | "vol"; color: string; range: (c: WaveCtx) => { min: number; max: number }; mid: boolean }[] = [
      { key: "paw", color: PAW, range: pawRange, mid: false },
      { key: "flow", color: FLOW, range: flowRange, mid: true },
      { key: "vol", color: VOL, range: volRange, mid: false },
    ];

    const paint = (nowSec: number) => {
      const c = ctxRef.current;
      const { w, h, recW } = sizeCanvas(canvas);
      g.fillStyle = GROUND;
      g.fillRect(0, 0, w, h);

      const band = h / 3;
      const sweep = reduce ? 0.92 : (nowSec % WINDOW_SEC) / WINDOW_SEC;
      const scale = Math.max(1.1, w / Math.max(recW, 1));
      const steps = Math.min(560, Math.max(180, Math.floor(w * 0.7)));
      const pts: { x: number; paw: number; flow: number; vol: number; skip: boolean }[] = [];
      for (let i = 0; i <= steps; i++) {
        const xNorm = i / steps;
        const dist = (xNorm - sweep + 1) % 1;
        const skip = !reduce && dist < GAP;
        const s = skip ? { paw: 0, flow: 0, vol: 0 } : sampleAtTime(c, nowSec - (1 - xNorm) * WINDOW_SEC);
        pts.push({ x: xNorm * w, paw: s.paw, flow: s.flow, vol: s.vol, skip });
      }

      for (let b = 0; b < 3; b++) {
        const tr = traces[b];
        const y0 = b * band;
        const y1 = y0 + band;
        const r = tr.range(c);
        const span = Math.max(0.01, r.max - r.min);
        const toY = (val: number) => y1 - 4 - ((val - r.min) / span) * (band - 8);

        g.strokeStyle = GRID;
        g.lineWidth = 0.8 * scale;
        g.beginPath();
        const baseY = tr.mid ? (y0 + y1) / 2 : y1 - 5;
        g.moveTo(0, baseY);
        g.lineTo(w, baseY);
        g.stroke();

        if (b > 0) {
          g.beginPath();
          g.moveTo(0, y0);
          g.lineTo(w, y0);
          g.stroke();
        }

        g.save();
        g.beginPath();
        g.strokeStyle = tr.color;
        g.shadowColor = tr.color;
        g.shadowBlur = 5 * scale;
        g.lineWidth = 1.8 * scale;
        g.lineJoin = "round";
        g.lineCap = "round";
        let started = false;
        for (const p of pts) {
          if (p.skip) {
            started = false;
            continue;
          }
          const y = toY(p[tr.key]);
          if (!started) {
            g.moveTo(p.x, y);
            started = true;
          } else {
            g.lineTo(p.x, y);
          }
        }
        g.stroke();
        g.restore();
      }

      if (!reduce) {
        g.strokeStyle = "rgba(232,237,244,0.4)";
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
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="h-40 w-full sm:h-52"
      role="img"
      aria-label={`Ventilator scalars. Peak ${Math.round(pip)}, plateau ${Math.round(pplat)}, exhaled volume ${Math.round(vtExhaled)}. ${kind}`}
    />
  );
}

export function LiveLoops({ ctx }: { ctx: WaveCtx }) {
  return (
    <div className="grid gap-3 p-3 sm:grid-cols-2">
      <LoopCanvas
        title="Pressure–volume"
        caption={ctx.overdistend ? "Beaking — overdistension" : "Compliance loop"}
        ctx={ctx}
        kind="pv"
        stroke={PAW}
      />
      <LoopCanvas
        title="Flow–volume"
        caption={ctx.leakFrac > 0.15 ? "Open loop — leak" : "Resistance loop"}
        ctx={ctx}
        kind="fv"
        stroke={FLOW}
      />
    </div>
  );
}

function LoopCanvas({
  title,
  caption,
  ctx,
  kind,
  stroke,
}: {
  title: string;
  caption: string;
  ctx: WaveCtx;
  kind: "pv" | "fv";
  stroke: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;
  const kindRef = useRef(kind);
  kindRef.current = kind;
  const strokeRef = useRef(stroke);
  strokeRef.current = stroke;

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

    const paint = (nowSec: number) => {
      const c = ctxRef.current;
      const loopKind = kindRef.current;
      const color = strokeRef.current;
      const { w, h, recW } = sizeCanvas(canvas);
      const scaleX = w / 280;
      const scaleY = h / 160;
      g.fillStyle = GROUND;
      g.fillRect(0, 0, w, h);

      g.strokeStyle = GRID;
      g.lineWidth = 0.9 * Math.max(1, w / Math.max(recW, 1));
      g.beginPath();
      g.moveTo(8 * scaleX, 152 * scaleY);
      g.lineTo(272 * scaleX, 152 * scaleY);
      g.moveTo(8 * scaleX, 8 * scaleY);
      g.lineTo(8 * scaleX, 152 * scaleY);
      if (loopKind === "fv") {
        g.moveTo(8 * scaleX, 80 * scaleY);
        g.lineTo(272 * scaleX, 80 * scaleY);
      }
      g.stroke();

      const d = loopKind === "pv" ? pvLoopPath(c, 280, 160) : fvLoopPath(c, 280, 160);
      g.save();
      g.scale(scaleX, scaleY);
      const path2d = new Path2D(d);
      g.strokeStyle = color;
      g.lineWidth = 1.8 / Math.max(scaleX, 0.5);
      g.lineJoin = "round";
      g.lineCap = "round";
      g.globalAlpha = 0.55;
      g.stroke(path2d);
      g.restore();

      if (!reduce) {
        const s = sampleAtTime(c, nowSec);
        const samples = sampleBreaths({ ...c, doubleTrigger: false, autoTrigger: false }, 1, 80);
        const vMax = Math.max(...samples.map((p) => p.vol), 1);
        const pMin = Math.min(...samples.map((p) => p.paw), 0);
        const pMax = Math.max(...samples.map((p) => p.paw), 1);
        const fAbs = Math.max(...samples.map((p) => Math.abs(p.flow)), 0.4);
        const x = (s.vol / vMax) * (w - 8 * scaleX) + 4 * scaleX;
        const y =
          loopKind === "pv"
            ? h - ((s.paw - pMin) / Math.max(1, pMax - pMin)) * (h - 8 * scaleY) - 4 * scaleY
            : h / 2 - (s.flow / fAbs) * (h / 2 - 4 * scaleY);
        g.fillStyle = color;
        g.shadowColor = color;
        g.shadowBlur = 8;
        g.beginPath();
        g.arc(x, y, 4 * Math.max(1, w / Math.max(recW, 1)), 0, Math.PI * 2);
        g.fill();
        g.shadowBlur = 0;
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
  }, []);

  return (
    <div className="border border-servo-line bg-servo p-3">
      <p className="font-mono text-2xs uppercase tracking-widest text-servo-muted">{title}</p>
      <canvas ref={canvasRef} className="mt-2 h-40 w-full" role="img" aria-label={title} />
      <p className="mt-1 text-2xs text-servo-muted">{caption}</p>
    </div>
  );
}
