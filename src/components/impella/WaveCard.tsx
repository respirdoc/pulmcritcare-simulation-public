import { useEffect, useRef, type ReactNode } from "react";
import {
  aoWave,
  beatPhase,
  lvWave,
  motorWave,
  type AicKind,
  type AicMetrics,
} from "@/lib/impella";
import { cn } from "@/lib/utils";

export type WaveDemoKind = AicKind;

function parseBox(raw: string): { hi: number; lo: number; mean?: number } {
  const s = raw.replace(/[−–—]/g, "-");
  const m = s.match(/(-?\d+)\s*\/\s*(-?\d+)(?:\s*\(\s*(-?\d+)\s*\))?/);
  if (!m) return { hi: 0, lo: 0 };
  return {
    hi: Number(m[1]),
    lo: Number(m[2]),
    mean: m[3] !== undefined ? Number(m[3]) : undefined,
  };
}

function demoMetrics(
  kind: WaveDemoKind,
  ao: string,
  lv: string,
  mc: string,
  alarm: string | null,
): AicMetrics {
  const a = parseBox(ao);
  const l = parseBox(lv);
  const c = parseBox(mc);
  const aoMean = a.mean ?? Math.round((a.hi + 2 * a.lo) / 3);
  const mcMean = c.mean ?? Math.round((c.hi + c.lo) / 2);
  const rp = kind === "rp_seated" || kind === "rp_fail";
  const redAlarm =
    kind === "in_lv" ||
    kind === "in_ao" ||
    kind === "cont_suction" ||
    kind === "motor_fail";
  return {
    kind,
    pumpLabel: rp ? "Impella RP With SmartAssist" : "Impella CP With SmartAssist",
    serial: "PCC-DEMO",
    aoSys: a.hi,
    aoDias: a.lo,
    aoMean,
    lvSys: l.hi,
    lvDias: l.lo,
    aoLabel: rp ? "PA" : "Ao",
    lvLabel: rp ? "CVP" : "LV",
    mcMax: c.hi,
    mcMin: c.lo,
    mcMean,
    flowMax: 0,
    flowMin: 0,
    flowMean: 0,
    purgeFlow: 14,
    purgePressure: 460,
    co: 0,
    cpo: 0,
    papi: 0,
    pLevel: 6,
    hr: kind === "vt" ? 178 : 92,
    map: aoMean,
    alarm: alarm ? { tone: redAlarm ? "red" : "yellow", text: alarm } : null,
    positionOk: kind === "seated" || kind === "rp_seated",
  };
}

export function WaveCard({
  id,
  title,
  kind,
  ao,
  lv,
  mc,
  alarm,
  children,
}: {
  id: string;
  title: string;
  kind: WaveDemoKind;
  ao: string;
  lv: string;
  mc: string;
  alarm: string | null;
  children: ReactNode;
}) {
  const m = demoMetrics(kind, ao, lv, mc, alarm);
  const zoomMc = kind !== "low_native" && kind !== "ecmella";
  const mcPad = 260;
  const mcLo = zoomMc ? Math.max(0, m.mcMean - mcPad) : 0;
  const mcHi = zoomMc ? Math.min(1400, m.mcMean + mcPad) : 1000;
  const placeLo = kind === "low_native" ? -20 : -40;
  const tells = tellChips(kind);

  return (
    <figure id={id} className="scroll-mt-24 overflow-hidden rounded-xl border border-rule bg-bg">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2 border-b border-rule px-4 py-3">
        <span className="font-semibold text-ink">{title}</span>
        <span className="font-mono text-2xs uppercase tracking-wider text-subtle">{kind.replaceAll("_", " ")}</span>
      </figcaption>

      {m.alarm && (
        <div
          className={cn(
            "px-4 py-1.5 font-mono text-2xs font-semibold uppercase tracking-wide",
            m.alarm.tone === "red" ? "bg-aic-red text-aic-fg" : "bg-aic-amber text-ink",
          )}
        >
          {m.alarm.text}
        </div>
      )}

      <div className="bg-aic p-2 sm:p-3">
        <MiniRow
          border="border-aic-red"
          yTop={160}
          yBot={placeLo}
          title={m.aoLabel === "PA" ? "Placement Signals (PA / CVP)" : "Placement Signals"}
          unit="mmHg"
          readout={
            <>
              <div className="text-2xs text-aic-muted">
                {m.aoLabel} <span>(mmHg)</span>
              </div>
              <div className="text-aic-red">
                <span className="text-base font-medium tabular">
                  {m.aoSys}/{m.aoDias}
                </span>
                <span className="ml-1 text-xs">({m.aoMean})</span>
              </div>
              <div className="mt-1.5 text-2xs text-aic-muted">{m.lvLabel}</div>
              <div className="text-aic-fg">
                <span className="text-base font-medium tabular">
                  {m.lvSys}/{m.lvDias}
                </span>
              </div>
            </>
          }
        >
          <DemoSweep
            metrics={m}
            yMin={placeLo}
            yMax={160}
            traces={[
              { color: "#ff2a2a", fn: aoWave, width: 2.1 },
              { color: "#f4f6f8", fn: lvWave, width: 1.9 },
            ]}
          />
        </MiniRow>

        <div className="h-1.5" />

        <MiniRow
          border="border-aic-green"
          yTop={Math.round(mcHi)}
          yBot={Math.round(mcLo)}
          title="Motor Current"
          unit="mA"
          readout={
            <>
              <div className="text-2xs text-aic-muted">Motor Current (mA)</div>
              <div className="text-aic-green">
                <span className="text-base font-medium tabular">
                  {m.mcMax}/{m.mcMin}
                </span>
                <span className="ml-1 text-xs">({m.mcMean})</span>
              </div>
              <div className="mt-1.5 text-2xs text-aic-muted">10 sec.</div>
            </>
          }
        >
          <DemoSweep
            metrics={m}
            yMin={mcLo}
            yMax={mcHi}
            traces={[{ color: "#1ee66a", fn: motorWave, width: 2.2 }]}
          />
        </MiniRow>
      </div>

      {tells.length > 0 && (
        <ul className="flex flex-wrap gap-1.5 border-t border-rule bg-wash px-4 py-2.5">
          {tells.map((t) => (
            <li
              key={t.label}
              className="inline-flex items-center gap-1.5 rounded-full border border-rule bg-bg px-2.5 py-0.5 text-2xs text-ink-muted"
            >
              <span className={cn("size-1.5 rounded-full", t.dot)} aria-hidden />
              {t.label}
            </li>
          ))}
        </ul>
      )}

      <div className="px-4 py-3 text-sm leading-relaxed text-ink-muted">{children}</div>
    </figure>
  );
}

function tellChips(kind: WaveDemoKind): { label: string; dot: string }[] {
  switch (kind) {
    case "seated":
      return [
        { label: "Red aortic", dot: "bg-aic-red" },
        { label: "White ventricular", dot: "bg-ink" },
        { label: "Green pulsatile", dot: "bg-aic-green" },
      ];
    case "in_lv":
      return [
        { label: "Both ventricular", dot: "bg-aic-red" },
        { label: "Green flat", dot: "bg-aic-green" },
      ];
    case "in_ao":
      return [
        { label: "Both aortic", dot: "bg-aic-red" },
        { label: "Green flat", dot: "bg-aic-green" },
      ];
    case "dias_suction":
      return [
        { label: "Position still correct", dot: "bg-ok" },
        { label: "White diastole < 0", dot: "bg-ink" },
        { label: "Green chatters in diastole", dot: "bg-aic-green" },
      ];
    case "cont_suction":
      return [
        { label: "White stays negative", dot: "bg-ink" },
        { label: "Traces overlay", dot: "bg-aic-red" },
        { label: "Green flattened + chatter", dot: "bg-aic-green" },
      ];
    case "afterload":
      return [
        { label: "Position correct", dot: "bg-ok" },
        { label: "Green mean high", dot: "bg-aic-green" },
        { label: "Flow stuck low", dot: "bg-warn" },
      ];
    case "low_native":
      return [
        { label: "White never crosses red", dot: "bg-ink" },
        { label: "AV not opening", dot: "bg-warn" },
        { label: "Native CO ≈ 0", dot: "bg-ok" },
      ];
    case "vt":
      return [
        { label: "Fast irregular spikes", dot: "bg-aic-red" },
        { label: "Signal not reliable", dot: "bg-warn" },
      ];
    case "motor_fail":
      return [
        { label: "Green mean collapsed", dot: "bg-aic-green" },
        { label: "Opposite of afterload", dot: "bg-crit" },
      ];
    case "ecmella":
      return [
        { label: "Pulse pressure ~4 mmHg", dot: "bg-aic-red" },
        { label: "White diastolic high", dot: "bg-ink" },
        { label: "AV not opening", dot: "bg-warn" },
      ];
    case "rp_seated":
      return [
        { label: "PA over CVP", dot: "bg-aic-red" },
        { label: "Green pulsatile", dot: "bg-aic-green" },
      ];
    case "rp_fail":
      return [
        { label: "PA pulse collapsed", dot: "bg-aic-red" },
        { label: "Green flat", dot: "bg-aic-green" },
        { label: "CVP not falling", dot: "bg-warn" },
      ];
    default:
      return [];
  }
}

function MiniRow({
  border,
  yTop,
  yBot,
  title,
  unit,
  readout,
  children,
}: {
  border: string;
  yTop: number;
  yBot: number;
  title: string;
  unit: string;
  readout: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={cn("grid grid-cols-1 overflow-hidden rounded-sm border sm:grid-cols-[minmax(0,1fr)_7.5rem]", border)}>
      <div className="relative h-36 overflow-hidden sm:h-40">
        <div className="pointer-events-none absolute left-1 top-1 z-10 font-mono text-2xs text-aic-muted">{yTop}</div>
        <div className="pointer-events-none absolute bottom-1 left-1 z-10 font-mono text-2xs text-aic-muted">{yBot}</div>
        <div className="pointer-events-none absolute right-2 top-1 z-10 hidden font-mono text-2xs text-aic-muted sm:block">
          {title} ({unit})
        </div>
        {children}
      </div>
      <div className="border-t border-inherit bg-aic px-2.5 py-2 font-mono leading-tight sm:border-l sm:border-t-0">
        {readout}
      </div>
    </div>
  );
}

function DemoSweep({
  metrics,
  yMin,
  yMax,
  traces,
}: {
  metrics: AicMetrics;
  yMin: number;
  yMax: number;
  traces: { color: string; fn: (t: number, m: AicMetrics) => number; width: number }[];
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const mRef = useRef(metrics);
  mRef.current = metrics;
  const tracesRef = useRef(traces);
  tracesRef.current = traces;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let visible = true;
    const windowSec = 10;
    const gap = 0.035;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const resize = () => {
      const rec = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rec.width * dpr));
      canvas.height = Math.max(1, Math.floor(rec.height * dpr));
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry?.isIntersecting ?? false;
      },
      { rootMargin: "80px" },
    );
    io.observe(canvas);

    const paint = (now: number) => {
      const m = mRef.current;
      const list = tracesRef.current;
      const w = canvas.width;
      const h = canvas.height;
      const recW = canvas.clientWidth || w;
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, w, h);

      const sweep = reduce ? 0.92 : (now % windowSec) / windowSec;
      const range = yMax - yMin;
      const toY = (val: number) => {
        const u = (val - yMin) / range;
        return h - u * (h - 4) - 2;
      };

      for (const tr of list) {
        ctx.save();
        ctx.beginPath();
        ctx.strokeStyle = tr.color;
        ctx.shadowColor = tr.color;
        ctx.shadowBlur = 3 * (w / Math.max(recW, 1));
        ctx.lineWidth = tr.width * Math.max(1.1, w / Math.max(recW, 1));
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        let started = false;
        const steps = Math.min(720, Math.max(200, w));
        for (let i = 0; i <= steps; i++) {
          const xNorm = i / steps;
          const dist = (xNorm - sweep + 1) % 1;
          if (!reduce && dist < gap) {
            started = false;
            continue;
          }
          const ageSec = (1 - xNorm) * windowSec;
          const phase = beatPhase(now - ageSec, m.hr, m.kind);
          const y = toY(tr.fn(phase, m));
          const x = xNorm * w;
          if (!started) {
            ctx.moveTo(x, y);
            started = true;
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.stroke();
        ctx.restore();
      }

      if (!reduce) {
        ctx.strokeStyle = "rgba(244,246,248,0.45)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(sweep * w, 0);
        ctx.lineTo(sweep * w, h);
        ctx.stroke();
      }
    };

    const loop = (ts: number) => {
      if (visible) paint(ts / 1000);
      raf = requestAnimationFrame(loop);
    };

    if (reduce) {
      paint(0);
    } else {
      raf = requestAnimationFrame(loop);
    }

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, [yMin, yMax]);

  return <canvas ref={ref} className="block h-full w-full" />;
}
