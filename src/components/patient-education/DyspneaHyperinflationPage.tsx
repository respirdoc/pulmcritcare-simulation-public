import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HyperinflationLungDiagram } from "@/components/patient-education/HyperinflationLungDiagram";
import { LungVolumeTrace } from "@/components/patient-education/LungVolumeTrace";
import { PatientEducationShell } from "@/components/patient-education/PatientEducationShell";
import {
  AIRWAY_COPY,
  AIRWAY_MODES,
  BreathEngine,
  SCENARIO_COPY,
  SCENARIO_IDS,
  explainBreathing,
  scenarioFromControls,
  type AirwayMode,
  type BreathSnapshot,
  type BreathingControls,
  type ScenarioId,
  type VolumeSample,
} from "@/lib/patient-education";
import { cn } from "@/lib/utils";

const INITIAL_CONTROLS: BreathingControls = {
  airway: "narrowed",
  pace: SCENARIO_COPY.rest.pace,
  pursedLip: false,
};

export function DyspneaHyperinflationPage() {
  const engineRef = useRef<BreathEngine | null>(null);
  if (!engineRef.current) engineRef.current = new BreathEngine(INITIAL_CONTROLS);

  const [controls, setControls] = useState<BreathingControls>(INITIAL_CONTROLS);
  const [playing, setPlaying] = useState(true);
  const [snapshot, setSnapshot] = useState<BreathSnapshot>(() => engineRef.current!.snapshot());
  const [history, setHistory] = useState<VolumeSample[]>(() => [...engineRef.current!.history]);

  const scenario = scenarioFromControls(controls);
  const explanation = explainBreathing(controls, snapshot);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      if (media.matches) setPlaying(false);
    };
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    engineRef.current?.setControls(controls);
  }, [controls]);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const engine = engineRef.current;
      if (!engine) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const next = engine.step(dt);
      setSnapshot(next);
      setHistory([...engine.history]);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  function applyScenario(id: ScenarioId) {
    const preset = SCENARIO_COPY[id];
    setControls((current) => ({
      ...current,
      pace: preset.pace,
      pursedLip: preset.pursedLip,
    }));
  }

  function applyAirway(airway: AirwayMode) {
    setControls((current) => ({ ...current, airway }));
  }

  return (
    <PatientEducationShell crumb="Dyspnea & Hyperinflation">
      <main
        className="mx-auto max-w-6xl px-4 pb-16 pt-8"
        data-education-page="dyspnea-hyperinflation"
        data-scenario={scenario ?? "custom"}
        data-airway={controls.airway}
        data-eelv={snapshot.eelvL.toFixed(2)}
        data-ic={snapshot.icL.toFixed(2)}
      >
        <p className="text-sm font-medium uppercase tracking-wide text-primary-700">Patient education</p>
        <h1 className="mt-2 max-w-3xl text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          Why breathing gets hard when lungs trap air
        </h1>
        <p className="mt-4 max-w-3xl text-base leading-relaxed text-ink-muted">
          At rest, air usually leaves before the next breath. When walking or climbing
          stairs, breaths get faster and deeper. If small airways are narrowed, air
          enters easily but leaves slowly, so leftover air stacks up. The lungs feel
          over-full, yet there is less room to take the next deep breath.
        </p>

        <div className="mt-6 grid grid-cols-2 gap-2 lg:grid-cols-4">
          {SCENARIO_IDS.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => applyScenario(id)}
              className={cn(
                "min-h-12 rounded-2xl border px-3 py-3 text-left text-sm font-semibold transition",
                scenario === id
                  ? "border-primary bg-primary text-primary-fg shadow-sm"
                  : "border-border bg-white text-ink hover:border-primary-200",
              )}
              aria-pressed={scenario === id}
              data-scenario-button={id}
              data-active={scenario === id ? "true" : "false"}
            >
              {SCENARIO_COPY[id].label}
            </button>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          {AIRWAY_MODES.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => applyAirway(id)}
              className={cn(
                "min-h-12 rounded-2xl border px-3 py-3 text-left text-sm font-semibold transition",
                controls.airway === id
                  ? "border-primary bg-primary text-primary-fg shadow-sm"
                  : "border-border bg-white text-ink hover:border-primary-200",
              )}
              aria-pressed={controls.airway === id}
              data-airway-button={id}
            >
              {AIRWAY_COPY[id].label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-sm text-ink-muted">{AIRWAY_COPY[controls.airway].hint}</p>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <Button
            type="button"
            variant="outline"
            className="h-11 min-w-28"
            onClick={() => setPlaying((value) => !value)}
            aria-pressed={!playing}
          >
            {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
            {playing ? "Pause" : "Play"}
          </Button>
          <label className="flex min-h-11 flex-1 flex-col justify-center gap-1 rounded-2xl border border-border bg-white px-4 py-2">
            <span className="flex items-center justify-between text-sm font-medium text-ink">
              Breathing pace / exertion
              <span className="font-mono text-xs text-ink-muted">{Math.round(snapshot.rr)} / min</span>
            </span>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={Math.round(controls.pace * 100)}
              onChange={(event) => {
                const pace = Number(event.target.value) / 100;
                setControls((current) => ({ ...current, pace, pursedLip: false }));
              }}
              className="pace-slider h-11 w-full"
              aria-label="Breathing pace and exertion"
              data-pace-slider="true"
            />
          </label>
        </div>

        <section className="mt-6 grid gap-4 lg:grid-cols-2">
          <HyperinflationLungDiagram snapshot={snapshot} airway={controls.airway} />
          <LungVolumeTrace history={history} snapshot={snapshot} />
        </section>

        <article className="mt-4 rounded-2xl border border-border bg-white p-5 shadow-sm">
          <p className="text-2xs font-semibold uppercase tracking-wider text-primary-700">
            What you are seeing
          </p>
          <p className="mt-2 text-base leading-relaxed text-ink" data-explanation="true">
            {explanation}
          </p>
          <p className="mt-3 rounded-2xl bg-primary-25 px-4 py-3 text-sm leading-relaxed text-ink">
            {controls.airway === "narrowed" && snapshot.eelvL > 3.2
              ? "The lungs are fuller than usual, but the extra air is stale leftover air. The useful room is the space still left under the full-lung ceiling."
              : "A comfortable breath needs empty space at the top of the lungs and a diaphragm that still has a dome, so it can pull down and draw air in."}
          </p>
        </article>

        <p className="mt-8 text-sm leading-relaxed text-ink-muted">
          For patient education and bedside discussion; not individualized medical advice.
        </p>
      </main>
    </PatientEducationShell>
  );
}
