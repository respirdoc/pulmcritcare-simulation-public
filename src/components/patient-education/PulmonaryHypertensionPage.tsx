import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PhCircuitDiagram } from "@/components/patient-education/PhCircuitDiagram";
import { PatientEducationShell } from "@/components/patient-education/PatientEducationShell";
import {
  CIRCUIT_SEGMENTS,
  HEMODYNAMIC_DEFINITIONS,
  MODE_COPY,
  MODE_HEMODYNAMICS,
  PH_MODES,
  SEGMENT_LABELS,
  definitionForMode,
  formatHemo,
  segmentExplanation,
  type CircuitSegment,
  type PhMode,
} from "@/lib/patient-education";
import { cn } from "@/lib/utils";

export function PulmonaryHypertensionPage() {
  const [mode, setMode] = useState<PhMode>("normal");
  const [selected, setSelected] = useState<CircuitSegment | null>("lung-capillaries");
  const [clinician, setClinician] = useState(false);
  const [playing, setPlaying] = useState(true);
  const copy = MODE_COPY[mode];
  const hemo = formatHemo(MODE_HEMODYNAMICS[mode]);
  const definition = definitionForMode(mode);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      if (media.matches) setPlaying(false);
    };
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  return (
    <PatientEducationShell crumb="Pulmonary Hypertension">
      <main className="mx-auto max-w-5xl px-4 pb-16 pt-8">
        <p className="text-sm font-medium uppercase tracking-wide text-primary-700">
          Patient education
        </p>
        <h1 className="mt-2 max-w-3xl text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          Pulmonary hypertension, around the full circuit
        </h1>
        <p className="mt-4 max-w-3xl text-base leading-relaxed text-ink-muted">
          The heart sits in the center. The top loop is the lungs; the bottom loop
          is the body. Tap a part of the circuit, then switch modes. Lung
          capillaries are the landmark: blue blood picks up oxygen and turns red
          there. Problems that start{" "}
          <strong className="font-semibold text-ink">before</strong> them are
          pre-capillary; backup that starts{" "}
          <strong className="font-semibold text-ink">after</strong> them is
          post-capillary.
        </p>

        <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {PH_MODES.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setMode(id)}
              className={cn(
                "min-h-12 rounded-2xl border px-3 py-3 text-left text-sm font-semibold transition",
                mode === id
                  ? "border-primary bg-primary text-primary-fg shadow-sm"
                  : "border-border bg-white text-ink hover:border-primary-200",
              )}
              aria-pressed={mode === id}
              data-mode={id}
              data-active={mode === id ? "true" : "false"}
            >
              {MODE_COPY[id].label}
            </button>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            className="h-11 min-w-28"
            onClick={() => setPlaying((value) => !value)}
            aria-pressed={!playing}
          >
            {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
            {playing ? "Pause flow" : "Play flow"}
          </Button>
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-3 rounded-full border border-border bg-white px-4 text-sm font-medium text-ink">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={clinician}
              onChange={(event) => setClinician(event.target.checked)}
            />
            Clinician View (RHC numbers)
          </label>
        </div>

        <section className="mt-6">
          <PhCircuitDiagram
            mode={mode}
            selected={selected}
            onSelect={setSelected}
            playing={playing}
            clinician={clinician}
          />
        </section>

        <section className="mt-4 grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
          <article className="rounded-2xl border border-border bg-white p-5 shadow-sm">
            <p className="text-2xs font-semibold uppercase tracking-wider text-primary-700">
              {selected ? SEGMENT_LABELS[selected].title : "Circuit"}
            </p>
            <p className="mt-2 text-base leading-relaxed text-ink">
              {selected
                ? segmentExplanation(mode, selected)
                : "Tap any part of the circuit to see what is happening there in this mode."}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {CIRCUIT_SEGMENTS.map((segment) => (
                <button
                  key={segment}
                  type="button"
                  onClick={() => setSelected(segment)}
                  className={cn(
                    "min-h-11 rounded-full border px-3 text-sm font-medium",
                    selected === segment
                      ? "border-primary-200 bg-primary-25 text-primary-700"
                      : "border-border text-ink-muted hover:border-primary-200",
                  )}
                >
                  {SEGMENT_LABELS[segment].short}
                </button>
              ))}
            </div>
          </article>

          <article className="rounded-2xl border border-border bg-white p-5 shadow-sm">
            <h2 className="text-xl font-semibold tracking-tight text-ink">{copy.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{copy.summary}</p>
            <p className="mt-3 rounded-2xl bg-primary-25 px-4 py-3 text-sm leading-relaxed text-ink">
              {copy.analogy}
            </p>
            <p className="mt-3 text-sm font-medium text-primary-700">{copy.whoHint}</p>
          </article>
        </section>

        {clinician ? (
          <section className="mt-4 rounded-2xl border border-border bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold text-ink">2022 ESC/ERS hemodynamics</h2>
            <p className="mt-1 text-sm text-ink-muted">{definition.rule}</p>
            <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <HemoStat label="mPAP" value={hemo.mPap} />
              <HemoStat label="PAWP" value={hemo.pawp} />
              <HemoStat label="PVR" value={hemo.pvr} />
              <HemoStat label="CO" value={hemo.co} />
            </dl>
            <ul className="mt-4 space-y-2 text-sm text-ink-muted">
              {(["normal", "precapillary", "ipcph", "cpcph"] as const).map((key) => (
                <li key={key}>
                  <span className="font-semibold text-ink">{HEMODYNAMIC_DEFINITIONS[key].name}: </span>
                  {HEMODYNAMIC_DEFINITIONS[key].rule}
                  {HEMODYNAMIC_DEFINITIONS[key].groups
                    ? ` · ${HEMODYNAMIC_DEFINITIONS[key].groups}`
                    : ""}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <p className="mt-8 text-sm leading-relaxed text-ink-muted">
          For patient education and bedside discussion; not individualized medical advice.
        </p>
      </main>
    </PatientEducationShell>
  );
}

function HemoStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-wash px-3 py-3">
      <dt className="text-2xs font-semibold uppercase tracking-wider text-subtle">{label}</dt>
      <dd className="mt-1 font-mono text-base text-ink">{value}</dd>
    </div>
  );
}
