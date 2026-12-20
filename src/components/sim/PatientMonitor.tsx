import { useMemo } from "react";
import { waveCtxFromState, type SimState } from "@/lib/sim";
import { cn } from "@/lib/utils";
import { LiveEcmoWaves } from "./LiveWaves";

export function PatientMonitor({
  state,
  mode,
  hybrid,
  disabled,
  onAction,
}: {
  state: SimState;
  mode: "VV" | "VA";
  hybrid: boolean;
  disabled: boolean;
  onAction: (id: string) => void;
}) {
  const v = state.values;
  const showUpper = mode === "VA" || hybrid;
  const arrested = state.arrested;
  const waveCtx = useMemo(() => waveCtxFromState(state), [state]);

  return (
    <section className="overflow-hidden rounded-2xl border border-console-border bg-console text-console-fg shadow-lg" aria-label="Patient monitor">
      <header className="flex items-center justify-between border-b border-console-border px-3 py-2">
        <p className="font-mono text-2xs uppercase tracking-widest text-console-muted">Patient monitor</p>
        <p className={cn("font-mono text-2xs uppercase tracking-wider", arrested ? "text-vital-crit" : "text-console-muted")}>
          {arrested ? state.arrestRhythm : "sinus"}
        </p>
      </header>

      <div className="grid grid-cols-3 gap-px bg-console-border">
        <Big label="HR" unit="/min" value={Math.round(v.hr ?? 0)} tone={toneHr(v.hr ?? 0)} />
        <Big label="SpO₂" unit="%" value={Math.round(v.spo2 ?? 0)} tone={toneSat(v.spo2 ?? 0)} />
        <Big label="MAP" unit="mmHg" value={Math.round(v.map ?? 0)} tone={toneMap(v.map ?? 0)} />
      </div>

      <div className="border-t border-console-border px-2 py-2">
        <div className="mb-1 flex items-baseline justify-between px-1">
          <p className="font-mono text-2xs uppercase tracking-widest text-console-muted">Arterial · CVP</p>
          <p className="font-mono text-2xs tabular text-console-fg">
            {Math.round(v.aoSys ?? (v.map ?? 0) + ((v.pp ?? 0) * 2) / 3)}/
            {Math.round(v.aoDias ?? (v.map ?? 0) - (v.pp ?? 0) / 3)} ({Math.round(v.map ?? 0)})
          </p>
        </div>
        <LiveEcmoWaves
          ctx={waveCtx}
          lanes={["abp", "cvp"]}
          tall
          ariaLabel="Arterial line and CVP stationary sweep"
        />
      </div>

      <div className="grid grid-cols-2 gap-px border-t border-console-border bg-console-border sm:grid-cols-4">
        {showUpper ? (
          <Small label="R-hand SpO₂" unit="%" value={Math.round(v.spo2Upper ?? v.spo2 ?? 0)} tone={toneSat(v.spo2Upper ?? v.spo2 ?? 0)} />
        ) : null}
        <Small label="Pulse P" unit="mmHg" value={Math.round(v.pp ?? 0)} />
        <Small label="CVP" unit="mmHg" value={Math.round(v.cvp ?? 0)} />
        {showUpper ? <Small label="PCWP" unit="mmHg" value={Math.round(v.pcwp ?? 0)} /> : null}
        <Small label="pH" value={(v.ph ?? 7.4).toFixed(2)} tone={(v.ph ?? 7.4) < 7.2 ? "crit" : (v.ph ?? 7.4) < 7.3 ? "warn" : "ok"} />
        <Small label="PaCO₂" unit="mmHg" value={Math.round(v.paco2 ?? 0)} tone={(v.paco2 ?? 0) > 60 ? "crit" : (v.paco2 ?? 0) > 50 ? "warn" : "ok"} />
        <Small label="PaO₂" unit="mmHg" value={Math.round(v.pao2 ?? 0)} />
        <Small label="HCO₃" unit="mmol" value={(v.hco3 ?? 0).toFixed(0)} />
        <Small label="Lactate" unit="mmol" value={(v.lactate ?? 0).toFixed(1)} tone={(v.lactate ?? 0) > 4 ? "crit" : (v.lactate ?? 0) > 2.2 ? "warn" : "ok"} />
        <Small label="Hb" unit="g/dL" value={(v.hb ?? 0).toFixed(1)} />
        <Small label="ACT" unit="s" value={Math.round(v.act ?? 0)} />
        <Small label="pfHb" unit="mg/dL" value={Math.round(v.pfhb ?? 0)} tone={(v.pfhb ?? 0) > 50 ? "crit" : (v.pfhb ?? 0) > 20 ? "warn" : "ok"} />
      </div>

      {hybrid ? (
        <div className="border-t border-console-border px-3 py-3">
          <div className="flex items-baseline justify-between gap-2">
            <p className="font-mono text-2xs uppercase tracking-widest text-console-muted">Hoffman clamp · venous return</p>
            <p className="font-mono text-sm tabular text-console-fg">{Math.round(v.gateVen ?? 70)}% open</p>
          </div>
          <p className="mt-1 font-mono text-2xs text-console-subtle">
            Q art {(v.qArt ?? 0).toFixed(1)} · Q ven {(v.qVen ?? 0).toFixed(1)} L/min
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={disabled}
              onClick={() => onAction("gate_tighten")}
              className="min-h-12 rounded-lg border border-console-border bg-console-2 px-2 text-sm font-medium text-console-fg disabled:opacity-40"
            >
              Tighten · more arterial
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onAction("gate_ease")}
              className="min-h-12 rounded-lg border border-console-border bg-console-2 px-2 text-sm font-medium text-console-fg disabled:opacity-40"
            >
              Ease · more venous
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function Big({
  label,
  unit,
  value,
  tone,
}: {
  label: string;
  unit: string;
  value: number;
  tone: "ok" | "warn" | "crit" | "neutral";
}) {
  return (
    <div className="bg-console px-3 py-3">
      <div className="flex items-baseline justify-between">
        <span className="font-mono text-2xs uppercase tracking-widest text-console-subtle">{label}</span>
        <span className="font-mono text-2xs text-console-subtle">{unit}</span>
      </div>
      <p className={cn("mt-1 font-mono text-4xl tabular leading-none", toneClass(tone))}>{value}</p>
    </div>
  );
}

function Small({
  label,
  unit,
  value,
  tone = "neutral",
}: {
  label: string;
  unit?: string;
  value: string | number;
  tone?: "ok" | "warn" | "crit" | "neutral";
}) {
  return (
    <div className="bg-console px-3 py-2">
      <div className="font-mono text-2xs uppercase tracking-widest text-console-subtle">
        {label}
        {unit ? <span className="ml-1 normal-case tracking-normal">{unit}</span> : null}
      </div>
      <p className={cn("mt-1 font-mono text-lg tabular leading-none", toneClass(tone))}>{value}</p>
    </div>
  );
}

function toneClass(tone: "ok" | "warn" | "crit" | "neutral") {
  if (tone === "crit") return "text-vital-crit";
  if (tone === "warn") return "text-vital-warn";
  if (tone === "ok") return "text-spo2";
  return "text-console-fg";
}

function toneSat(v: number) {
  if (v < 80) return "crit" as const;
  if (v < 88) return "warn" as const;
  return "ok" as const;
}
function toneMap(v: number) {
  if (v < 55) return "crit" as const;
  if (v < 65) return "warn" as const;
  return "ok" as const;
}
function toneHr(v: number) {
  if (v < 40 || v > 160) return "crit" as const;
  if (v < 50) return "warn" as const;
  return "neutral" as const;
}
