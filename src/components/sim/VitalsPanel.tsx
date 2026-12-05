import { vitals, type SimState, type VitalDef, type VitalTone } from "@/lib/sim";
import { cn } from "@/lib/utils";

const GROUPS: { id: NonNullable<VitalDef["group"]>; label: string }[] = [
  { id: "patient", label: "Patient" },
  { id: "circuit", label: "Circuit" },
  { id: "gas", label: "Gas" },
];

function toneClass(tone: VitalTone) {
  if (tone === "crit") return "text-vital-crit";
  if (tone === "warn") return "text-vital-warn";
  if (tone === "ok") return "text-vital-ok";
  return "text-console-fg";
}

export function VitalsPanel({
  state,
  mode,
}: {
  state: SimState;
  mode: "VV" | "VA";
}) {
  const hybrid = !!(state.flags.vavMode || state.flags.vvaMode);
  const shown = vitals.filter((d) => {
    if (d.key === "spo2Upper" && mode !== "VA" && !hybrid) return false;
    if ((d.key === "qArt" || d.key === "qVen" || d.key === "gateVen") && !hybrid) return false;
    return true;
  });

  return (
    <div className="console-grid overflow-hidden rounded-2xl border border-console-border p-3 shadow-lg sm:p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="font-mono text-2xs uppercase tracking-widest text-console-subtle">Monitor</span>
        <span
          className={cn(
            "font-mono text-xs uppercase tracking-wide",
            state.arrested ? "text-vital-crit" : "text-console-muted",
          )}
        >
          {state.arrested ? state.arrestRhythm : "sinus"}
        </span>
      </div>
      <div className="grid gap-4">
        {GROUPS.map((g) => (
          <div key={g.id}>
            <h3 className="mb-2 font-mono text-2xs uppercase tracking-widest text-console-subtle">
              {g.label}
            </h3>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {shown
                .filter((d) => d.group === g.id)
                .map((d) => (
                  <VitalCell key={d.key} def={d} state={state} />
                ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function VitalCell({ def, state }: { def: VitalDef; state: SimState }) {
  const raw = state.values[def.key];
  if (typeof raw !== "number") return null;
  const tone: VitalTone = def.tone ? def.tone(raw, state) : "neutral";
  const decimals = def.decimals ?? 0;
  return (
    <div className="rounded-lg bg-console-2 px-2 py-2">
      <div className="text-2xs uppercase tracking-wide text-console-subtle">{def.label}</div>
      <div className={cn("mt-0.5 font-mono text-lg font-medium tabular leading-none", toneClass(tone))}>
        {raw.toFixed(decimals)}
        {def.unit ? (
          <span className="ml-0.5 text-2xs font-normal text-console-subtle">{def.unit}</span>
        ) : null}
      </div>
    </div>
  );
}
