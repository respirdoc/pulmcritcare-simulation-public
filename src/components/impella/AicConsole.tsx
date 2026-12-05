import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  aicMetrics,
  aoWave,
  beatPhase,
  lvWave,
  motorWave,
  type AicMetrics,
  type AicScreen,
  type ImpellaMode,
  type ImpellaState,
} from "@/lib/impella";
import { cn } from "@/lib/utils";

export function AicConsole({
  state,
  mode,
  disabled,
  muted,
  screen,
  onScreen,
  onPLevel,
  onMute,
}: {
  state: ImpellaState;
  mode: ImpellaMode;
  disabled: boolean;
  muted: boolean;
  screen: AicScreen;
  onScreen: (s: AicScreen) => void;
  onPLevel: (next: number) => void;
  onMute: () => void;
}) {
  const m = useMemo(() => aicMetrics(state, mode), [state, mode]);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const clock = now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const date = now.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" });
  const alarmOn = !!m.alarm && !muted;
  const flowSpin = m.flowMean < 0.3 ? "is-stopped" : m.flowMean < 1.6 ? "is-slow" : "";

  return (
    <div
      className="overflow-hidden rounded-2xl border border-console-border bg-aic text-aic-fg shadow-lg"
      role="img"
      aria-label={`${m.pumpLabel} placement screen`}
    >
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-aic-line px-3 py-1.5 font-mono text-2xs text-aic-muted">
        <span className="text-aic-fg">{m.pumpLabel}</span>
        <span>S/N {m.serial}</span>
        <span className="hidden sm:inline">
          {date} {clock}
        </span>
        <span className="ml-auto">AIC SN PCC-IC4186</span>
        <span>V8.1</span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2 w-4 rounded-[1px] border border-aic-green" />
          100%
        </span>
      </header>

      {m.alarm && (
        <div
          className={cn(
            "flex items-center justify-between gap-3 px-3 py-1.5 font-mono text-xs font-semibold uppercase tracking-wide",
            m.alarm.tone === "red" ? "bg-aic-red text-aic-fg" : "bg-aic-amber text-ink",
            alarmOn && "alarm-pulse",
          )}
        >
          <span>{muted ? "Alarm muted" : m.alarm.text}</span>
          <span className="text-2xs font-normal normal-case tracking-normal opacity-80">
            {m.kind === "seated" || m.kind === "rp_seated" ? "" : kindHint(m)}
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_13.5rem]">
        <div className="order-2 min-w-0 lg:order-1">
          {screen === "placement" ? (
            <PlacementScreen key="placement" m={m} />
          ) : (
            <PurgeScreen key="purge" m={m} />
          )}
          <Footer m={m} flowSpin={flowSpin} rp={mode === "RP"} />
        </div>
        <SoftKeys
          m={m}
          disabled={disabled}
          muted={muted}
          screen={screen}
          onScreen={onScreen}
          onPLevel={onPLevel}
          onMute={onMute}
        />
      </div>
    </div>
  );
}

function kindHint(m: AicMetrics) {
  if (m.kind === "in_lv") return "Both signals ventricular · motor current flat";
  if (m.kind === "in_ao") return "Both signals aortic · motor current flat";
  if (m.kind === "dias_suction") return "LV diastolic collapse · reduce P, fill";
  if (m.kind === "cont_suction") return "Continuous suction · empty inlet";
  if (m.kind === "vt") return "Signal not reliable in VT";
  if (m.kind === "low_native") return "Low native pulse · motor current flattened";
  if (m.kind === "rp_fail") return "RP under-forwarding";
  return "";
}

function PlacementScreen({ m }: { m: AicMetrics }) {
  const mcPad = 260;
  const mcLo = Math.max(0, m.mcMean - mcPad);
  const mcHi = Math.min(1400, m.mcMean + mcPad);
  return (
    <div className="space-y-1.5 p-2 sm:p-3">
      <WaveRow
        border="border-aic-red"
        yTop={160}
        yBot={-20}
        unit="mmHg"
        title="Placement Signals"
        right={
          <div className="font-mono leading-tight">
            <div className="text-2xs text-aic-muted">
              {m.aoLabel} <span className="text-aic-muted">(mmHg)</span>
            </div>
            <div className="text-aic-red">
              <span className="text-lg font-medium tabular">
                {m.aoSys}/{m.aoDias}
              </span>
              <span className="ml-1 text-sm">({m.aoMean})</span>
            </div>
            <div className="mt-2 text-2xs text-aic-muted">{m.lvLabel}</div>
            <div className="text-aic-fg">
              <span className="text-lg font-medium tabular">
                {m.lvSys}/{m.lvDias}
              </span>
            </div>
            <div className="mt-2 text-2xs text-aic-muted">10 sec.</div>
          </div>
        }
      >
        <SweepCanvas
          metrics={m}
          yMin={-20}
          yMax={160}
          traces={[
            { color: "#ff2a2a", fn: aoWave, width: 2.3 },
            { color: "#f4f6f8", fn: lvWave, width: 2.1 },
          ]}
        />
      </WaveRow>

      <WaveRow
        border="border-aic-green"
        yTop={Math.round(mcHi)}
        yBot={Math.round(mcLo)}
        unit="mA"
        title="Motor Current"
        right={
          <div className="font-mono leading-tight">
            <div className="text-2xs text-aic-muted">Motor Current (mA)</div>
            <div className="text-aic-green">
              <span className="text-lg font-medium tabular">
                {m.mcMax}/{m.mcMin}
              </span>
              <span className="ml-1 text-sm">({m.mcMean})</span>
            </div>
            <div className="mt-2 text-2xs text-aic-muted">10 sec.</div>
          </div>
        }
      >
        <SweepCanvas
          metrics={m}
          yMin={mcLo}
          yMax={mcHi}
          traces={[{ color: "#1ee66a", fn: motorWave, width: 2.4 }]}
        />
      </WaveRow>
    </div>
  );
}

function PurgeScreen({ m }: { m: AicMetrics }) {
  const high = m.purgePressure > 800 || m.purgeFlow < 5;
  return (
    <div className="space-y-3 p-3 sm:p-4">
      <p className="font-mono text-2xs uppercase tracking-widest text-aic-muted">Purge system</p>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-sm border border-aic-line px-3 py-3">
          <div className="text-2xs text-aic-muted">Purge Flow</div>
          <div className={cn("mt-1 font-mono text-3xl tabular", high && m.purgeFlow < 5 ? "text-aic-red" : "text-aic-fg")}>
            {m.purgeFlow}
            <span className="ml-1 text-sm text-aic-muted">ml/h</span>
          </div>
        </div>
        <div className="rounded-sm border border-aic-line px-3 py-3">
          <div className="text-2xs text-aic-muted">Purge Pressure</div>
          <div className={cn("mt-1 font-mono text-3xl tabular", high ? "text-aic-red" : "text-aic-fg")}>
            {m.purgePressure}
            <span className="ml-1 text-sm text-aic-muted">mmHg</span>
          </div>
        </div>
      </div>
      <div className="h-32 overflow-hidden rounded-sm border border-aic-green/40">
        <SweepCanvas
          metrics={m}
          yMin={0}
          yMax={1400}
          traces={[
            {
              color: "#1ee66a",
              fn: (_t, mm) => 200 + mm.purgePressure * 0.7 + Math.sin(_t * 8) * (high ? 80 : 12),
              width: 2.2,
            },
          ]}
        />
      </div>
      <p className="font-mono text-2xs text-aic-muted">
        Target 300–700 mmHg · 4–30 ml/h. Cassette heparin is still heparin.
      </p>
    </div>
  );
}

function WaveRow({
  border,
  yTop,
  yBot,
  unit,
  title,
  right,
  children,
}: {
  border: string;
  yTop: number;
  yBot: number;
  unit: string;
  title: string;
  right: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={cn("grid grid-cols-1 overflow-hidden rounded-sm border sm:grid-cols-[minmax(0,1fr)_8.5rem]", border)}>
      <div className="relative h-40 overflow-hidden sm:h-52">
        <div className="pointer-events-none absolute left-1 top-1 z-10 font-mono text-2xs text-aic-muted">
          {yTop}
        </div>
        <div className="pointer-events-none absolute bottom-1 left-1 z-10 font-mono text-2xs text-aic-muted">
          {yBot}
        </div>
        <div className="pointer-events-none absolute right-2 top-1 z-10 hidden font-mono text-2xs text-aic-muted sm:block">
          {title} ({unit})
        </div>
        {children}
      </div>
      <div className="border-t border-inherit bg-aic px-3 py-2 sm:border-l sm:border-t-0">{right}</div>
    </div>
  );
}

function SweepCanvas({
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
    const windowSec = 10;
    const gap = 0.035;

    const resize = () => {
      const rec = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rec.width * dpr));
      canvas.height = Math.max(1, Math.floor(rec.height * dpr));
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const loop = (ts: number) => {
      const m = mRef.current;
      const list = tracesRef.current;
      const w = canvas.width;
      const h = canvas.height;
      const recW = canvas.clientWidth || w;
      const now = ts / 1000;
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, w, h);

      const sweep = (now % windowSec) / windowSec;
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
        ctx.shadowBlur = 6 * (w / Math.max(recW, 1));
        ctx.lineWidth = tr.width * Math.max(1.2, w / Math.max(recW, 1));
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        let started = false;
        const steps = Math.min(900, Math.max(240, w));
        for (let i = 0; i <= steps; i++) {
          const xNorm = i / steps;
          const dist = (xNorm - sweep + 1) % 1;
          if (dist < gap) {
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

      ctx.strokeStyle = "rgba(244,246,248,0.45)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sweep * w, 0);
      ctx.lineTo(sweep * w, h);
      ctx.stroke();

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [yMin, yMax]);

  return <canvas ref={ref} className="block h-full w-full" />;
}

function Footer({ m, flowSpin, rp }: { m: AicMetrics; flowSpin: string; rp: boolean }) {
  return (
    <div className="grid grid-cols-2 gap-px border-t border-aic-line bg-aic-line sm:grid-cols-4">
      <div className="flex items-center gap-2 bg-aic px-3 py-2.5">
        <Impeller className={flowSpin} />
        <div>
          <div className="font-mono text-2xs text-aic-muted">Impella Flow</div>
          <div className="flex items-baseline gap-2">
            <div className="font-mono text-2xl font-medium tabular leading-none">{m.flowMean.toFixed(1)}</div>
            <div className="font-mono text-2xs leading-tight text-aic-muted">
              <div>{m.flowMax.toFixed(1)} Max</div>
              <div>{m.flowMin.toFixed(1)} Min</div>
            </div>
            <span className="font-mono text-2xs text-aic-muted">L/min</span>
          </div>
        </div>
      </div>
      <div className="bg-aic px-3 py-2.5">
        <div className="font-mono text-2xs text-aic-muted">Purge System</div>
        <div className="mt-0.5 font-mono text-xs tabular text-aic-fg">
          Purge Flow {m.purgeFlow} ml/h
        </div>
        <div className="font-mono text-xs tabular text-aic-fg">Purge Pressure {m.purgePressure} mmHg</div>
      </div>
      <div className="bg-aic px-3 py-2.5">
        <div className="font-mono text-2xs text-aic-muted">Cardiac Output (L/min)</div>
        <div className="mt-0.5 font-mono text-2xl font-medium tabular">{m.co.toFixed(1)}</div>
      </div>
      <div className="bg-aic px-3 py-2.5">
        <div className="font-mono text-2xs text-aic-muted">
          {rp ? "PAPi" : "Cardiac Power Output (Watts)"}
        </div>
        <div className="mt-0.5 font-mono text-2xl font-medium tabular">
          {rp ? m.papi.toFixed(1) : m.cpo.toFixed(1)}
        </div>
      </div>
    </div>
  );
}

function SoftKeys({
  m,
  disabled,
  muted,
  screen,
  onScreen,
  onPLevel,
  onMute,
}: {
  m: AicMetrics;
  disabled: boolean;
  muted: boolean;
  screen: AicScreen;
  onScreen: (s: AicScreen) => void;
  onPLevel: (n: number) => void;
  onMute: () => void;
}) {
  return (
    <div className="order-1 border-b border-aic-navy bg-aic-navy p-2 lg:order-2 lg:flex lg:flex-col lg:justify-center lg:gap-3 lg:border-b-0 lg:border-l lg:p-3">
      <p className="font-mono text-2xs uppercase tracking-widest text-aic-muted">Flow control</p>
      <div className="grid grid-cols-[1fr_5.5rem_1fr] gap-2">
        <button
          type="button"
          disabled={disabled || m.pLevel <= 1}
          onClick={() => onPLevel(m.pLevel - 1)}
          className="min-h-14 rounded-md bg-aic-navy-2 font-mono text-sm text-aic-fg disabled:opacity-40"
        >
          DOWN
        </button>
        <div className="grid place-items-center rounded-md bg-aic-fg font-mono text-xl font-semibold text-ink">
          P-{m.pLevel}
        </div>
        <button
          type="button"
          disabled={disabled || m.pLevel >= 9}
          onClick={() => onPLevel(m.pLevel + 1)}
          className="min-h-14 rounded-md bg-aic-navy-2 font-mono text-sm text-aic-fg disabled:opacity-40"
        >
          UP
        </button>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-2 lg:mt-0">
        <Key label="Mute" active={muted} onClick={onMute} disabled={disabled && !m.alarm} />
        <Key
          label={screen === "placement" ? "Waves" : "Purge"}
          active={screen === "placement"}
          onClick={() => onScreen(screen === "placement" ? "purge" : "placement")}
        />
        <Key label="Purge" active={screen === "purge"} onClick={() => onScreen("purge")} />
      </div>
    </div>
  );
}

function Key({
  label,
  active,
  disabled,
  onClick,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "min-h-12 rounded-md border bg-aic-navy-2 px-2 font-mono text-2xs uppercase tracking-wide text-aic-fg disabled:opacity-40",
        active ? "border-aic-green text-aic-green" : "border-aic-line",
      )}
    >
      {label}
    </button>
  );
}

function Impeller({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8 shrink-0 impeller-spin", className)} aria-hidden>
      <circle cx="16" cy="16" r="14" className="fill-none stroke-aic-fg" strokeWidth="1.4" />
      <g className="fill-aic-fg">
        <ellipse cx="16" cy="8" rx="4.2" ry="6.2" />
        <ellipse cx="16" cy="24" rx="4.2" ry="6.2" />
        <ellipse cx="8" cy="16" rx="6.2" ry="4.2" />
        <ellipse cx="24" cy="16" rx="6.2" ry="4.2" />
      </g>
      <circle cx="16" cy="16" r="3.2" className="fill-aic" />
    </svg>
  );
}
