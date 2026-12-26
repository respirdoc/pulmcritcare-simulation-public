import { useMemo } from "react";
import { waveCtxFromState, type SimState } from "@/lib/sim";
import { cn } from "@/lib/utils";
import { LiveEcmoWaves } from "./LiveWaves";

const ALARM_COPY: Record<string, string> = {
  "CODE BLUE": "Pump stopped — patient in arrest",
  "PUMP FAIL": "Pump drive failure",
  "AIR DETECT": "Arterial bubble detected",
  "PRE-ARREST": "Low flow — patient unstable",
  "ΔP HIGH": "Pressure drop across oxygenator high",
  "CHATTER / SUCTION": "Venous pressure low — suction",
  "A-LIMB STASIS": "Arterial limb stasis",
  "V-LIMB STASIS": "Venous limb stasis",
  "A-LIMB LOW FLOW": "Arterial return flow low",
  "V-LIMB LOW FLOW": "Venous return flow low",
  DESAT: "Check patient saturation",
  HYPOTENSION: "Check patient pressure",
  "DIFFERENTIAL SAT": "Differential hypoxia",
  "LIMB THREAT": "Limb ischemia",
  BLEEDING: "Bleeding — check anticoagulation",
};

const ALARM_ORDER = [
  "CODE BLUE",
  "PUMP FAIL",
  "AIR DETECT",
  "PRE-ARREST",
  "ΔP HIGH",
  "CHATTER / SUCTION",
  "A-LIMB STASIS",
  "V-LIMB STASIS",
  "A-LIMB LOW FLOW",
  "V-LIMB LOW FLOW",
  "DIFFERENTIAL SAT",
  "LIMB THREAT",
  "BLEEDING",
  "DESAT",
  "HYPOTENSION",
];

const CRIT = new Set(["CODE BLUE", "PUMP FAIL", "AIR DETECT", "PRE-ARREST"]);

function round(n: number | undefined, digits = 0) {
  if (typeof n !== "number" || Number.isNaN(n)) return "----";
  return digits === 0 ? Math.round(n).toString() : n.toFixed(digits);
}

export function CardiohelpScreen({
  state,
  disabled,
  muted,
  onMute,
  onAction,
}: {
  state: SimState;
  disabled: boolean;
  muted?: boolean;
  onMute?: () => void;
  onAction: (id: string) => void;
}) {
  const v = state.values;
  const flow = v.flow ?? 0;
  const rpm = v.rpm ?? 0;
  const stopped = flow < 0.15;
  const part = v.part ?? (stopped ? 3 : 28 + flow * 26);
  const deltaP = v.deltaP ?? (stopped ? 1 : 15);
  const partShown = Math.round(part);
  const deltaShown = Math.round(deltaP);
  const pintShown = partShown - deltaShown;
  const waveCtx = useMemo(() => waveCtxFromState(state), [state]);
  const alarmId = ALARM_ORDER.find((id) => state.alarms.includes(id));
  const crit = !!alarmId && CRIT.has(alarmId);
  const mm = String(Math.floor(state.timeSec / 60)).padStart(2, "0");
  const ss = String(Math.floor(state.timeSec % 60)).padStart(2, "0");
  const rpmPct = Math.max(0, Math.min(100, (rpm / 5000) * 100));
  const bubble = state.alarms.includes("AIR DETECT");

  return (
    <section className="overflow-hidden rounded-2xl border border-hls-bezel bg-hls text-hls-ink shadow-sm" aria-label="ECMO pump console">
      <div className="flex items-center justify-between px-4 py-2">
        <p className="font-mono text-2xs font-semibold tracking-[0.22em] text-hls-muted">CARDIOHELP</p>
        <p className="font-mono text-2xs tracking-wider text-hls-muted">HLS</p>
      </div>

      <div className="mx-2 mb-2 overflow-hidden rounded-xl border border-hls-line bg-hls-face">
        <div
          className={cn(
            "flex min-h-10 items-center justify-between gap-3 px-3 py-1.5",
            alarmId && crit && "bg-crit text-primary-fg",
            alarmId && !crit && "bg-hls-banner text-hls-ink",
            alarmId && "alarm-pulse",
          )}
          role="status"
        >
          <p className="text-xs font-semibold leading-snug">
            {alarmId ? (muted ? `Muted · ${ALARM_COPY[alarmId]}` : ALARM_COPY[alarmId]) : "System ready"}
          </p>
          <span className="flex shrink-0 items-center gap-2">
            {onMute ? (
              <button type="button" onClick={onMute} className="pressable min-h-11 px-2 font-mono text-2xs uppercase tracking-wide">
                {muted ? "Muted" : "Silence"}
              </button>
            ) : null}
            <span className="font-mono text-2xs tabular">{mm}:{ss}</span>
          </span>
        </div>

        <div className="grid gap-3 p-3 sm:grid-cols-2 sm:p-4">
          <div>
            <div className="flex items-baseline justify-between">
              <span className="text-2xs font-semibold uppercase tracking-widest text-hls-muted">Blood flow</span>
              <span className="text-2xs text-hls-muted">L/min</span>
            </div>
            <p className="mt-1 font-mono text-5xl font-medium tabular leading-none text-hls-flow">
              {stopped ? "0.00" : flow.toFixed(2)}
            </p>
          </div>

          <div>
            <div className="flex items-baseline justify-between">
              <span className="text-2xs font-semibold uppercase tracking-widest text-hls-muted">Speed</span>
              <span className="text-2xs text-hls-muted">rpm</span>
            </div>
            <p className="mt-1 font-mono text-4xl font-medium tabular leading-none">
              {Math.round(rpm)}
            </p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-hls-line">
              <div className="h-full bg-hls-bar" style={{ width: `${rpmPct}%` }} />
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <PumpKey label="− RPM" disabled={disabled} onClick={() => onAction("rpm_down")} />
              <PumpKey label="+ RPM" disabled={disabled} onClick={() => onAction("rpm_up")} />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 border-t border-hls-line px-3 py-3 sm:grid-cols-2">
          <GasKey
            label="FiO₂"
            unit="%"
            value={String(Math.round((v.fdo2 ?? 0.8) * 100))}
            disabled={disabled}
            onDown={() => onAction("fdo2_down")}
            onUp={() => onAction("fdo2_up")}
          />
          <GasKey
            label="Gas flow"
            hint="sweep"
            unit="L/min"
            value={(v.sweep ?? 0).toFixed(1)}
            disabled={disabled}
            onDown={() => onAction("sweep_down")}
            onUp={() => onAction("sweep_up")}
          />
        </div>

        <div className="grid grid-cols-2 border-t border-hls-line sm:grid-cols-4">
          <Readout symbol="Pven" unit="mmHg" value={round(v.pven)} />
          <Readout symbol="Pint" unit="mmHg" value={String(pintShown)} />
          <Readout symbol="Part" unit="mmHg" value={String(partShown)} />
          <Readout symbol="Δp" unit="mmHg" value={String(deltaShown)} warn={deltaP > 40} />
        </div>

        <div className="border-t border-hls-line bg-console px-2 py-2">
          <p className="mb-1 px-1 font-mono text-2xs uppercase tracking-widest text-hls-muted">
            Drainage · pump flow
          </p>
          <LiveEcmoWaves
            ctx={waveCtx}
            lanes={["pven", "flow"]}
            ariaLabel="Drainage pressure and pump flow stationary sweep"
          />
        </div>

        <div className="grid grid-cols-2 border-t border-hls-line sm:grid-cols-4">
          <Readout symbol="Tart" unit="°C" value={(v.tart ?? 36.5).toFixed(1)} />
          <Readout symbol="SvO₂" unit="%" value={round(v.svo2)} />
          <Readout symbol="Hb" unit="g/dL" value={(v.hb ?? 0).toFixed(1)} />
          <Readout symbol="Bubble" unit="" value={bubble ? "AIR" : "OK"} warn={bubble} />
        </div>
      </div>
    </section>
  );
}

function PumpKey({ label, disabled, onClick }: { label: string; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="pressable min-h-12 rounded-lg border border-hls-line bg-hls text-sm font-semibold text-hls-ink disabled:opacity-40"
    >
      {label}
    </button>
  );
}

function GasKey({
  label,
  hint,
  unit,
  value,
  disabled,
  onDown,
  onUp,
}: {
  label: string;
  hint?: string;
  unit: string;
  value: string;
  disabled: boolean;
  onDown: () => void;
  onUp: () => void;
}) {
  return (
    <div className="rounded-lg border border-hls-line bg-hls px-2 py-2">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-2xs font-semibold uppercase tracking-widest text-hls-muted">
          {label}
          {hint ? <span className="ml-1 font-normal normal-case tracking-normal">{hint}</span> : null}
        </span>
        <span className="text-2xs text-hls-muted">{unit}</span>
      </div>
      <div className="mt-1 grid grid-cols-[3rem_1fr_3rem] items-center gap-2">
        <button
          type="button"
          disabled={disabled}
          onClick={onDown}
          className="pressable min-h-12 rounded-lg border border-hls-line bg-hls-face text-xl font-medium disabled:opacity-40"
          aria-label={`Decrease ${label}`}
        >
          −
        </button>
        <p className="text-center font-mono text-3xl font-medium tabular leading-none">{value}</p>
        <button
          type="button"
          disabled={disabled}
          onClick={onUp}
          className="pressable min-h-12 rounded-lg border border-hls-line bg-hls-face text-xl font-medium disabled:opacity-40"
          aria-label={`Increase ${label}`}
        >
          +
        </button>
      </div>
    </div>
  );
}

function Readout({
  symbol,
  unit,
  value,
  warn,
}: {
  symbol: string;
  unit: string;
  value: string;
  warn?: boolean;
}) {
  return (
    <div className="border-hls-line px-3 py-2 sm:border-l sm:first:border-l-0">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-2xs font-medium text-hls-muted">{symbol}</span>
        <span className="text-2xs text-hls-muted">{unit}</span>
      </div>
      <p className={cn("mt-1 font-mono text-2xl tabular leading-none", warn ? "text-crit" : "text-hls-ink")}>
        {value}
      </p>
    </div>
  );
}
