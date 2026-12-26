import { useMemo, useState } from "react";
import { kindFromState, waveCtxFromState, type VentState } from "@/lib/vent";
import { cn } from "@/lib/utils";
import { LiveLoops, LiveScalars } from "./LiveWaves";

export type VentScreen = "scalars" | "loops";

const CRIT_ALARMS = new Set(["TENSION", "DESAT", "PRE-ARREST", "APNEA", "MH"]);

type Tile = {
  id: string;
  label: string;
  value: string;
  down: string;
  up: string;
};

function servoMode(mode: string) {
  if (mode === "PC") return "PC";
  if (mode === "PSV") return "PS/CPAP";
  if (mode === "SIMV") return "SIMV (VC)+PS";
  return "VC";
}

function tilesFor(mode: string, v: VentState["values"]): Tile[] {
  const o2: Tile = { id: "o2", label: "O₂ %", value: String(Math.round((v.fio2 ?? 0.4) * 100)), down: "fio2_down", up: "fio2_up" };
  const peep: Tile = { id: "peep", label: "PEEP", value: String(Math.round(v.peep ?? 0)), down: "peep_down", up: "peep_up" };
  const rr: Tile = { id: "rr", label: "RR", value: String(Math.round(v.rr ?? 0)), down: "rr_down", up: "rr_up" };
  const vt: Tile = { id: "vt", label: "VT mL", value: String(Math.round(v.vt ?? 0)), down: "vt_down", up: "vt_up" };
  const ti: Tile = { id: "ti", label: "Ti s", value: (v.ti ?? 0.9).toFixed(2), down: "ti_down", up: "ti_up" };
  const pc: Tile = { id: "pc", label: "PC above", value: String(Math.round(v.pc ?? 0)), down: "pc_down", up: "pc_up" };
  const ps: Tile = { id: "ps", label: "PS above", value: String(Math.round(v.ps ?? 0)), down: "ps_down", up: "ps_up" };
  const trig: Tile = {
    id: "trig",
    label: "Trig L/min",
    value: (v.trigger ?? 1).toFixed(1),
    down: "trigger_sens",
    up: "trigger_desens",
  };
  if (mode === "PC") return [pc, rr, peep, o2, ti, trig];
  if (mode === "PSV") return [ps, peep, o2, trig];
  return [vt, rr, peep, o2, ti, trig];
}

export function VentConsole({
  state,
  muted,
  screen,
  disabled,
  onScreen,
  onMute,
  onAction,
}: {
  state: VentState;
  muted: boolean;
  screen: VentScreen;
  disabled: boolean;
  onScreen: (s: VentScreen) => void;
  onMute: () => void;
  onAction: (id: string) => void;
}) {
  const ctx = useMemo(() => waveCtxFromState(state), [state]);
  const kind = kindFromState(state);
  const v = state.values;
  const mode = state.text.mode ?? "VC";
  const alarm = state.alarms[0];
  const crit = !!alarm && CRIT_ALARMS.has(alarm);
  const [modeOpen, setModeOpen] = useState(false);
  const tiles = tilesFor(mode, v);

  return (
    <section className="overflow-hidden rounded-2xl border border-servo-line bg-servo text-servo-fg shadow-md" aria-label="Ventilator">
      <header className="flex items-center gap-2 border-b border-servo-line px-2 py-2">
        <button
          type="button"
          disabled={disabled}
          onClick={() => setModeOpen((open) => !open)}
          className="pressable min-h-11 rounded-md bg-servo-yellow px-3 font-mono text-sm font-semibold text-ink disabled:opacity-50"
        >
          {servoMode(mode)}
        </button>
        <span className="font-mono text-2xs uppercase tracking-widest text-servo-muted">Adult</span>
        <span className="ml-auto font-mono text-xs tabular text-servo-muted">{state.text.ie ?? "1:2"}</span>
        <button
          type="button"
          onClick={onMute}
          className={cn(
            "pressable min-h-11 rounded-md border border-servo-line px-3 font-mono text-2xs uppercase tracking-wide",
            muted ? "bg-servo-2 text-servo-muted" : "text-servo-fg",
          )}
        >
          {muted ? "Silenced" : "Silence"}
        </button>
      </header>

      {modeOpen ? (
        <div className="view-enter grid grid-cols-3 gap-1 border-b border-servo-line p-2">
          {(
            [
              ["mode_vc", "VC", mode === "VC"],
              ["mode_pc", "PC", mode === "PC"],
              ["mode_psv", "PS/CPAP", mode === "PSV"],
            ] as const
          ).map(([id, label, active]) => (
            <button
              key={id}
              type="button"
              disabled={disabled}
              onClick={() => {
                onAction(id);
                setModeOpen(false);
              }}
              className={cn(
                "pressable min-h-12 rounded-md border font-mono text-sm font-semibold disabled:opacity-40",
                active ? "border-servo-yellow bg-servo-yellow text-ink" : "border-servo-line text-servo-fg",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      ) : null}

      {alarm ? (
        <div
          className={cn(
            "flex min-h-10 items-center justify-between gap-3 px-3 font-mono text-xs font-semibold uppercase tracking-wide",
            crit ? "bg-crit text-primary-fg" : "bg-servo-yellow text-ink",
            !muted && "alarm-pulse",
          )}
          role="status"
        >
          <span>{muted ? `Muted · ${alarm}` : alarm}</span>
        </div>
      ) : null}

      <div className="flex gap-1 border-b border-servo-line px-2 py-1">
        {(
          [
            ["scalars", "Waves"],
            ["loops", "Loops"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => onScreen(id)}
            className={cn(
              "pressable min-h-11 flex-1 font-mono text-2xs uppercase tracking-widest",
              screen === id ? "text-servo-yellow" : "text-servo-muted",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {screen === "scalars" ? (
        <div className="sm:grid sm:grid-cols-[6.75rem_minmax(0,1fr)]">
          <div className="order-2 grid grid-cols-4 border-t border-servo-line sm:order-1 sm:grid-cols-1 sm:border-r sm:border-t-0">
            <Measure label="Ppeak" unit="cmH₂O" value={Math.round(v.pip ?? 0)} tone="yellow" hot={(v.pip ?? 0) >= 35} />
            <Measure label="Pplat" unit="cmH₂O" value={Math.round(v.pplat ?? 0)} tone="yellow" hot={(v.pplat ?? 0) >= 30} />
            <Measure label="PEEP" unit="cmH₂O" value={Math.round(v.peep ?? 0)} tone="yellow" />
            <Measure label="Auto" unit="cmH₂O" value={Math.round(v.autoPeep ?? 0)} tone="yellow" hot={(v.autoPeep ?? 0) >= 6} />
            <Measure label="VTe" unit="mL" value={Math.round(v.vtExhaled ?? 0)} tone="green" />
            <Measure label="MVe" unit="L" value={(v.ve ?? 0).toFixed(1)} tone="green" />
            <Measure label="RR" unit="/min" value={Math.round(v.totalRr ?? 0)} tone="white" />
            <Measure label="O₂" unit="%" value={Math.round((v.fio2 ?? 0) * 100)} tone="white" />
          </div>
          <div className="order-1 min-w-0 sm:order-2">
            <LiveScalars ctx={ctx} pip={v.pip ?? 0} pplat={v.pplat ?? 0} vtExhaled={v.vtExhaled ?? 0} kind={kind} />
          </div>
        </div>
      ) : (
        <LiveLoops ctx={ctx} />
      )}

      <div className="grid grid-cols-2 gap-1 border-t border-servo-line p-1 sm:grid-cols-4">
        {tiles.map((tile) => (
          <div key={tile.id} className="bg-servo-2 px-2 py-2">
            <div className="flex items-baseline justify-between gap-1">
              <span className="font-mono text-2xs uppercase tracking-widest text-servo-muted">{tile.label}</span>
            </div>
            <p className="my-1 text-center font-mono text-xl tabular leading-none text-servo-fg">{tile.value}</p>
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                disabled={disabled}
                onClick={() => onAction(tile.down)}
                className="pressable min-h-11 rounded-md border border-servo-line text-lg text-servo-fg disabled:opacity-40"
                aria-label={`Decrease ${tile.label}`}
              >
                −
              </button>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onAction(tile.up)}
                className="pressable min-h-11 rounded-md border border-servo-line text-lg text-servo-fg disabled:opacity-40"
                aria-label={`Increase ${tile.label}`}
              >
                +
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-1 border-t border-servo-line p-1">
        <button
          type="button"
          disabled={disabled}
          onClick={() => onAction("insp_hold")}
          className="pressable min-h-12 rounded-md border border-servo-line font-mono text-xs uppercase tracking-wide text-servo-fg disabled:opacity-40"
        >
          Insp. hold
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onAction("exp_hold")}
          className="pressable min-h-12 rounded-md border border-servo-line font-mono text-xs uppercase tracking-wide text-servo-fg disabled:opacity-40"
        >
          Exp. hold
        </button>
      </div>
    </section>
  );
}

function Measure({
  label,
  unit,
  value,
  tone,
  hot,
}: {
  label: string;
  unit: string;
  value: string | number;
  tone: "yellow" | "green" | "white";
  hot?: boolean;
}) {
  return (
    <div className="bg-servo px-2 py-1.5 sm:py-2">
      <div className="font-mono text-2xs uppercase tracking-widest text-servo-muted">
        {label} <span className="normal-case tracking-normal">{unit}</span>
      </div>
      <div
        className={cn(
          "font-mono text-xl tabular leading-none sm:text-2xl",
          hot ? "text-crit" : tone === "yellow" ? "text-servo-yellow" : tone === "green" ? "text-servo-green" : "text-servo-fg",
        )}
      >
        {value}
      </div>
    </div>
  );
}
