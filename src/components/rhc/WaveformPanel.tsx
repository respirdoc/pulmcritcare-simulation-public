import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import type { RhcState } from "@/lib/rhc";
import { kindOf, waveCaption, waveCtxFromState, type PacChannel } from "@/lib/rhc";
import { LiveRhCWaves } from "./LiveWaves";

type Channel = PacChannel | "all";

const TRACES: {
  id: PacChannel;
  label: string;
  text: string;
}[] = [
  { id: "ra", label: "RA", text: "text-cath-cyan" },
  { id: "rv", label: "RV", text: "text-cath-fg" },
  { id: "pa", label: "PA", text: "text-cath-yellow" },
  { id: "pcwp", label: "PCWP", text: "text-cath-green" },
];

export function WaveformPanel({ state }: { state: RhcState }) {
  const kind = kindOf(state);
  const ctx = useMemo(() => waveCtxFromState(state), [state]);
  const [channel, setChannel] = useState<Channel>("pa");
  const caption = waveCaption(kind, state);
  const wedge = state.alarms.includes("WEDGE?");
  const focused = TRACES.find((trace) => trace.id === channel);

  return (
    <section className="overflow-hidden rounded-2xl border border-cath-line bg-cath text-cath-fg shadow-md" aria-label="Hemodynamic monitor">
      <header className="flex items-center justify-between gap-3 border-b border-cath-line px-3 py-2">
        <p className="font-mono text-2xs uppercase tracking-widest text-cath-muted">Right heart catheter</p>
        <p className="font-mono text-2xs uppercase tracking-widest text-cath-muted">
          {kind === "normal" ? "sinus" : kind}
          {ctx.afib && kind !== "afib" ? " · afib" : ""}
          {ctx.trSevere ? " · tr" : ""}
        </p>
      </header>

      <div className="grid grid-cols-5 gap-1 p-1">
        {TRACES.map((trace) => (
          <button
            key={trace.id}
            type="button"
            onClick={() => setChannel(trace.id)}
            className={cn(
              "pressable min-h-12 rounded-md border font-mono text-xs font-semibold",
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
            "pressable min-h-12 rounded-md border font-mono text-xs font-semibold",
            channel === "all" ? "border-cath-fg bg-cath-2 text-cath-fg" : "border-cath-line text-cath-muted",
          )}
        >
          All
        </button>
      </div>

      {focused ? (
        <FocusedTrace state={state} trace={focused} ctx={ctx} />
      ) : (
        <div className="space-y-1 px-2 pb-2">
          <p className="px-1 font-mono text-2xs uppercase tracking-widest text-cath-muted">
            Shared mmHg scale · ECG timed
          </p>
          <LiveRhCWaves
            key="all"
            ctx={ctx}
            channels={["ecg", "ra", "rv", "pa", "pcwp"]}
            tall
            theme="cath"
            showMarks
            ariaLabel="All chambers with ECG on a shared mmHg scale"
          />
          <div className="grid grid-cols-4 gap-1 px-1">
            {TRACES.map((trace) => (
              <div key={trace.id} className="text-center">
                <div className={cn("font-mono text-2xs uppercase tracking-widest", trace.text)}>{trace.label}</div>
                <div className="font-mono text-2xs text-cath-fg">{reading(trace.id, state)}</div>
              </div>
            ))}
          </div>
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
  ctx,
}: {
  state: RhcState;
  trace: (typeof TRACES)[number];
  ctx: ReturnType<typeof waveCtxFromState>;
}) {
  return (
    <div className="px-2 pb-2">
      <div className="mb-1 flex items-end justify-between px-1">
        <p className={cn("font-mono text-2xs uppercase tracking-widest", trace.text)}>{trace.label} · mmHg</p>
        <p className={cn("font-mono text-3xl tabular leading-none", trace.text)}>{reading(trace.id, state)}</p>
      </div>
      <LiveRhCWaves
        key={trace.id}
        ctx={ctx}
        channels={["ecg", trace.id]}
        tall
        theme="cath"
        showMarks
        ariaLabel={`${trace.label} waveform with ECG, mmHg scale`}
      />
    </div>
  );
}

function reading(id: PacChannel, state: RhcState) {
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
