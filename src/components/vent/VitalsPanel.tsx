import { vitals, type VentState, type VitalDef, type VitalTone } from "@/lib/vent";
import { cn } from "@/lib/utils";

const GROUPS: { id: NonNullable<VitalDef["group"]>; label: string }[] = [
  { id: "patient", label: "Bedside" },
  { id: "gas", label: "Gas" },
  { id: "mech", label: "Mechanics" },
];

function toneClass(tone: VitalTone) {
  if (tone === "crit") return "text-vital-crit";
  if (tone === "warn") return "text-vital-warn";
  if (tone === "ok") return "text-vital-ok";
  return "text-console-fg";
}

export function VitalsPanel({ state, compact }: { state: VentState; compact?: boolean }) {
  return (
    <div className="console-grid overflow-hidden rounded-2xl border border-console-border p-3 shadow-lg sm:p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="font-mono text-2xs uppercase tracking-widest text-console-subtle">
          Bedside monitor
        </span>
        <span
          className={cn(
            "font-mono text-xs uppercase tracking-wide",
            state.arrested ? "text-vital-crit" : "text-console-muted",
          )}
        >
          {state.arrested ? "pre-arrest" : "arterial / ABG"}
        </span>
      </div>
      <div className={cn("grid gap-4", compact && "gap-3")}>
        {GROUPS.map((g) => (
          <div key={g.id}>
            <h3 className="mb-2 font-mono text-2xs uppercase tracking-widest text-console-subtle">
              {g.label}
            </h3>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {vitals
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

function VitalCell({ def, state }: { def: VitalDef; state: VentState }) {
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
