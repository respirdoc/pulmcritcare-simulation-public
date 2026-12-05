import { useState } from "react";
import { cn } from "@/lib/utils";
import type { RhcState } from "@/lib/rhc";
import { paShape, pcwpShape, raShape, rvShape, type PacKind } from "@/lib/rhc/waves";

const MONO = "IBM Plex Mono, monospace";

type Channel = "ra" | "rv" | "pa" | "pcwp" | "all";
type WaveKind = PacKind;

function toPath(
  samples: number,
  cycles: number,
  fn: (t: number) => number,
  w: number,
  h: number,
): string {
  let d = "";
  for (let i = 0; i <= samples; i++) {
    const x = (i / samples) * w;
    const t = (i / samples) * cycles;
    const y = h - fn(t) * (h - 8) - 4;
    d += i === 0 ? `M ${x.toFixed(1)} ${y.toFixed(1)}` : ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
}

function kindOf(state: RhcState): WaveKind {
  const f = state.flags;
  if (f.notZeroed) return "low";
  if (f.tamponade && !f.drained) return "tamponade";
  if (f.overwedge || f.falseWedge) return "overwedge";
  if (f.largeV) return "largeV";
  if (f.rvStrain || f.rvInfarct || f.massivePe || f.precapPh || (f.airEmbolus && !f.airCleared))
    return "strain";
  return "normal";
}

const TRACES: {
  id: Exclude<Channel, "all">;
  label: string;
  stroke: string;
  text: string;
  fn: (t: number, kind: WaveKind) => number;
  marks?: boolean;
}[] = [
  { id: "ra", label: "RA", stroke: "stroke-cath-cyan", text: "text-cath-cyan", fn: raShape, marks: true },
  { id: "rv", label: "RV", stroke: "stroke-cath-fg", text: "text-cath-fg", fn: rvShape },
  { id: "pa", label: "PA", stroke: "stroke-cath-yellow", text: "text-cath-yellow", fn: paShape },
  { id: "pcwp", label: "PCWP", stroke: "stroke-cath-green", text: "text-cath-green", fn: pcwpShape, marks: true },
];

export function WaveformPanel({ state }: { state: RhcState }) {
  const kind = kindOf(state);
  const [channel, setChannel] = useState<Channel>("pa");
  const caption = captionFor(kind, state);
  const wedge = state.alarms.includes("WEDGE?");
  const focused = TRACES.find((trace) => trace.id === channel);

  return (
    <section className="overflow-hidden rounded-2xl border border-cath-line bg-cath text-cath-fg shadow-lg" aria-label="Hemodynamic monitor">
      <header className="flex items-center justify-between gap-3 border-b border-cath-line px-3 py-2">
        <p className="font-mono text-2xs uppercase tracking-widest text-cath-muted">Right heart catheter</p>
        <p className="font-mono text-2xs uppercase tracking-widest text-cath-muted">
          {kind === "normal" ? "sinus" : kind}
        </p>
      </header>

      <div className="grid grid-cols-5 gap-1 p-1">
        {TRACES.map((trace) => (
          <button
            key={trace.id}
            type="button"
            onClick={() => setChannel(trace.id)}
            className={cn(
              "min-h-12 rounded-md border font-mono text-xs font-semibold",
              channel === trace.id ? "border-cath-fg bg-cath-2 text-cath-fg" : "border-cath-line text-cath-muted",
              wedge && trace.id === "pcwp" && channel !== "pcwp" && "border-cath-yellow text-cath-yellow",
            )}
          >
            {trace.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setChannel("all")}
          className={cn(
            "min-h-12 rounded-md border font-mono text-xs font-semibold",
            channel === "all" ? "border-cath-fg bg-cath-2 text-cath-fg" : "border-cath-line text-cath-muted",
          )}
        >
          All
        </button>
      </div>

      {focused ? (
        <FocusedTrace state={state} trace={focused} kind={kind} />
      ) : (
        <div className="space-y-1 px-2 pb-2">
          {TRACES.map((trace) => (
            <TraceRow key={trace.id} state={state} trace={trace} kind={kind} tall={false} />
          ))}
        </div>
      )}

      <p className="border-t border-cath-line px-3 py-2 text-2xs leading-relaxed text-cath-muted">{caption}</p>

      <div className="grid grid-cols-2 gap-px border-t border-cath-line bg-cath-line sm:grid-cols-4">
        <Num label="RA" value={Math.round(state.values.ra ?? 0).toString()} tone="text-cath-cyan" />
        <Num
          label="RV"
          value={`${Math.round(state.values.rvSys ?? 0)}/${Math.round(state.values.ra ?? 0)}`}
          tone="text-cath-fg"
        />
        <Num
          label="PA"
          value={`${Math.round(state.values.paSys ?? 0)}/${Math.round(state.values.paDias ?? 0)} (${Math.round(state.values.paMean ?? 0)})`}
          tone="text-cath-yellow"
        />
        <Num label="PCWP" value={Math.round(state.values.pcwp ?? 0).toString()} tone="text-cath-green" />
        <Num label="CO" value={(state.values.co ?? 0).toFixed(1)} unit="L/min" />
        <Num label="CI" value={(state.values.ci ?? 0).toFixed(1)} unit="L/min/m²" />
        <Num label="SvO₂" value={Math.round(state.values.svo2 ?? 0).toString()} unit="%" />
        <Num label="MAP" value={Math.round(state.values.map ?? 0).toString()} unit="mmHg" hot={(state.values.map ?? 0) < 65} />
        <Num label="SVR" value={Math.round(state.values.svr ?? 0).toString()} unit="dyn" />
        <Num label="PVR" value={(state.values.pvr ?? 0).toFixed(1)} unit="WU" hot={(state.values.pvr ?? 0) > 3} />
        <Num label="PAPi" value={(state.values.papi ?? 0).toFixed(1)} hot={(state.values.papi ?? 0) < 1} />
        <Num label="CPO" value={(state.values.cpo ?? 0).toFixed(2)} unit="W" hot={(state.values.cpo ?? 0) < 0.6} />
      </div>
    </section>
  );
}

function FocusedTrace({
  state,
  trace,
  kind,
}: {
  state: RhcState;
  trace: (typeof TRACES)[number];
  kind: WaveKind;
}) {
  return (
    <div className="px-2 pb-2">
      <div className="mb-1 flex items-end justify-between px-1">
        <p className={cn("font-mono text-2xs uppercase tracking-widest", trace.text)}>{trace.label}</p>
        <p className={cn("font-mono text-3xl tabular leading-none", trace.text)}>{reading(trace.id, state)}</p>
      </div>
      <TraceRow state={state} trace={trace} kind={kind} tall />
    </div>
  );
}

function TraceRow({
  state,
  trace,
  kind,
  tall,
}: {
  state: RhcState;
  trace: (typeof TRACES)[number];
  kind: WaveKind;
  tall: boolean;
}) {
  const h = tall ? 132 : 56;
  const useKind =
    kind === "overwedge" || kind === "largeV" ? (trace.id === "pcwp" ? kind : "normal") : kind;
  const path = toPath(220, tall ? 2.4 : 2, (t) => trace.fn(t, useKind), 520, h);

  return (
    <div className={cn("grid items-center gap-2", tall ? "grid-cols-1" : "grid-cols-[3.2rem_1fr]")}>
      {tall ? null : (
        <div className="text-right">
          <div className={cn("font-mono text-2xs uppercase tracking-widest", trace.text)}>{trace.label}</div>
          <div className="font-mono text-2xs text-cath-fg">{reading(trace.id, state)}</div>
        </div>
      )}
      <div className={cn("monitor-sweep-host w-full", tall ? "h-36 sm:h-44" : "h-14")}>
        <svg viewBox={`0 0 520 ${h}`} className="h-full w-full" role="img" aria-label={`${trace.label} waveform`}>
          <path d={`M0 ${h / 2} H520`} className="stroke-cath-line" strokeWidth="0.6" />
          <path d={path} className={cn(trace.stroke, "fill-none")} strokeWidth={tall ? 2.2 : 1.7} strokeLinejoin="round" strokeLinecap="round" />
          {trace.marks && useKind !== "overwedge" && useKind !== "low" ? (
            <Marks kind={useKind} channel={trace.id} h={h} />
          ) : null}
        </svg>
        <span className="monitor-sweep" aria-hidden />
      </div>
    </div>
  );
}

function reading(id: Exclude<Channel, "all">, state: RhcState) {
  const v = state.values;
  if (id === "ra") return `${Math.round(v.ra ?? 0)}`;
  if (id === "rv") return `${Math.round(v.rvSys ?? 0)}/${Math.round(v.ra ?? 0)}`;
  if (id === "pa") return `${Math.round(v.paSys ?? 0)}/${Math.round(v.paDias ?? 0)}`;
  return `${Math.round(v.pcwp ?? 0)}`;
}

function Num({
  label,
  value,
  unit,
  tone = "text-cath-fg",
  hot,
}: {
  label: string;
  value: string;
  unit?: string;
  tone?: string;
  hot?: boolean;
}) {
  return (
    <div className="bg-cath px-2 py-2">
      <div className="font-mono text-2xs uppercase tracking-widest text-cath-muted">
        {label}
        {unit ? <span className="ml-1 normal-case tracking-normal">{unit}</span> : null}
      </div>
      <div className={cn("mt-1 font-mono text-lg tabular leading-none", hot ? "text-cath-red" : tone)}>{value}</div>
    </div>
  );
}

function Marks({ kind, channel, h }: { kind: WaveKind; channel: string; h: number }) {
  const scale = h / 56;
  const isPcwp = channel === "pcwp";
  const aX = isPcwp ? 52 : 42;
  const vX = isPcwp ? 172 : 161;
  const xX = isPcwp ? 110 : 104;
  const yX = isPcwp ? 214 : 203;
  const aY = (kind === "tamponade" ? 18 : 14) * scale;
  const vY = (kind === "largeV" && isPcwp ? 6 : kind === "tamponade" ? 20 : 18) * scale;
  const yLabel = kind === "tamponade" ? "y∅" : "y";
  return (
    <g className="fill-cath-muted" fontSize={Math.min(11, 8 * scale)} fontFamily={MONO}>
      <text x={aX} y={aY}>a</text>
      {kind !== "largeV" ? <text x={xX} y={44 * scale}>x</text> : null}
      <text x={vX} y={vY}>v</text>
      <text x={yX} y={(kind === "tamponade" ? 36 : 44) * scale}>{yLabel}</text>
    </g>
  );
}

function captionFor(kind: WaveKind, state: RhcState): string {
  if (kind === "tamponade") return "Equalized diastolic plateau. RA y descent blunted.";
  if (kind === "largeV") return "Giant v waves on the wedge — read the tracing, not the mean.";
  if (kind === "overwedge") return "Damped, too-high wedge. Confirm sat / fluoro / morphology.";
  if (kind === "strain") return "Tall PA, low PCWP, RA struggling. RV strain pattern.";
  if (kind === "low") return "Every chamber is impossibly low. Check the zero.";
  if (state.flags.notZeroed) return "Transducer height looks wrong.";
  return "Pick a chamber. RA a/x/v/y, RV, PA with notch, PCWP a/v. Read end-expiration.";
}
