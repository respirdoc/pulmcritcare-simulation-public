import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HyperinflationLungDiagram } from "@/components/patient-education/HyperinflationLungDiagram";
import { LungVolumeTrace } from "@/components/patient-education/LungVolumeTrace";
import { PatientEducationShell } from "@/components/patient-education/PatientEducationShell";
import { SegmentedControl } from "@/components/patient-education/SegmentedControl";
import {
  AIRWAY_COPY,
  AIRWAY_MODES,
  BreathEngine,
  INHALER_COPY,
  INHALER_SUPPORTS,
  SCENARIO_COPY,
  SCENARIO_IDS,
  explainBreathing,
  resolvedInhaler,
  scenarioFromControls,
  summaryForBreathing,
  type AirwayMode,
  type BreathSnapshot,
  type BreathingControls,
  type InhalerSupport,
  type ScenarioId,
  type VolumeSample,
} from "@/lib/patient-education";
import { surfaceCardClass } from "@/lib/card";
import { cn } from "@/lib/utils";

const INITIAL_CONTROLS: BreathingControls = {
  airway: "narrowed",
  pace: SCENARIO_COPY.rest.pace,
  pursedLip: false,
  inhaler: "none",
};

export function DyspneaHyperinflationPage() {
  const engineRef = useRef<BreathEngine | null>(null);
  if (!engineRef.current) engineRef.current = new BreathEngine(INITIAL_CONTROLS);

  const [controls, setControls] = useState<BreathingControls>(INITIAL_CONTROLS);
  const [playing, setPlaying] = useState(true);
  const [snapshot, setSnapshot] = useState<BreathSnapshot>(() => engineRef.current!.snapshot());
  const [history, setHistory] = useState<VolumeSample[]>(() => [...engineRef.current!.history]);

  const scenario = scenarioFromControls(controls);
  const inhaler = resolvedInhaler(controls);
  const explanation = explainBreathing(controls, snapshot);
  const summary = summaryForBreathing(controls, snapshot);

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
    setControls((current) => ({
      ...current,
      airway,
      inhaler: airway === "healthy" ? "none" : (current.inhaler ?? "none"),
    }));
  }

  function applyInhaler(next: InhalerSupport) {
    setControls((current) => ({
      ...current,
      airway: next === "none" ? current.airway : "narrowed",
      inhaler: next,
    }));
  }

  return (
    <PatientEducationShell crumb="Dyspnea & Hyperinflation">
      <main
        className="mx-auto max-w-6xl px-4 pb-12 pt-3"
        data-education-page="dyspnea-hyperinflation"
        data-scenario={scenario ?? "custom"}
        data-airway={controls.airway}
        data-inhaler={inhaler}
        data-pursed={controls.pursedLip ? "true" : "false"}
        data-eelv={snapshot.eelvL.toFixed(2)}
        data-ic={snapshot.icL.toFixed(2)}
        data-vt={snapshot.vtL.toFixed(2)}
        data-rr={snapshot.rr.toFixed(1)}
        data-volume={snapshot.volumeL.toFixed(2)}
        data-phase={snapshot.phase}
        data-phase-progress={snapshot.phaseProgress.toFixed(2)}
      >
        <div className="flex flex-col lg:h-[calc(100dvh-5.25rem)]">
        <h1 className="max-w-3xl text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          Why breathing gets hard when lungs trap air
        </h1>
        <p className="mt-2 max-w-3xl text-base leading-relaxed text-ink-muted">
          At rest, air usually leaves before the next breath. When walking or climbing
          stairs, breaths get faster and deeper. If small airways are narrowed, air
          enters easily but leaves slowly, so leftover air stacks up. The lungs feel
          over-full, yet there is less room to take the next deep breath.
        </p>

        <SegmentedControl
          className="mt-4"
          columns={4}
          ariaLabel="Breathing scenario"
          value={scenario}
          onChange={applyScenario}
          options={SCENARIO_IDS.map((id) => ({
            value: id,
            label: SCENARIO_COPY[id].label,
            attrs: { "data-scenario-button": id },
          }))}
        />

        <div className="mt-2 grid items-start gap-2 lg:grid-cols-2">
          <SegmentedControl
            ariaLabel="Airway condition"
            value={controls.airway}
            onChange={applyAirway}
            options={AIRWAY_MODES.map((id) => ({
              value: id,
              label: AIRWAY_COPY[id].label,
              attrs: { "data-airway-button": id },
            }))}
          />

          <SegmentedControl
            ariaLabel="Inhaler support"
            value={inhaler}
            onChange={applyInhaler}
            options={INHALER_SUPPORTS.map((id) => ({
              value: id,
              label: INHALER_COPY[id].label,
              attrs: { "data-inhaler-button": id },
            }))}
          />
        </div>

        <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
          <Button
            type="button"
            variant="outline"
            className="h-11 min-w-28"
            onClick={() => setPlaying((value) => !value)}
            aria-pressed={!playing}
          >
            {playing ? <Pause className="size-4" /> : <Play className="play-icon size-4" />}
            {playing ? "Pause" : "Play"}
          </Button>
          <Button
            type="button"
            variant={controls.pursedLip ? "default" : "outline"}
            className={cn(
              "h-11 min-w-40 border",
              controls.pursedLip ? "border-primary hover:bg-primary-700" : "border-border",
            )}
            onClick={() => setControls((current) => ({ ...current, pursedLip: !current.pursedLip }))}
            aria-pressed={controls.pursedLip}
            data-pursed-toggle="true"
          >
            Pursed-lip breathing
          </Button>
          <label className={cn(surfaceCardClass, "flex min-h-11 flex-1 flex-col justify-center gap-1 px-4 py-1.5")}>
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
                setControls((current) => ({ ...current, pace }));
              }}
              className="pace-slider h-8 w-full"
              aria-label="Breathing pace and exertion"
              data-pace-slider="true"
            />
          </label>
        </div>

        <section className="mt-3 grid gap-3 lg:min-h-0 lg:flex-1 lg:grid-cols-2" data-education-visuals="true">
          <HyperinflationLungDiagram snapshot={snapshot} airway={controls.airway} inhaler={inhaler} />
          <LungVolumeTrace history={history} snapshot={snapshot} airway={controls.airway} />
        </section>
        </div>

        <article className={cn(surfaceCardClass, "mt-4 p-4")}>
          <h2 className="text-sm font-semibold text-ink">What you are seeing</h2>
          <p className="mt-2 text-base leading-relaxed text-ink" data-explanation="true">
            {explanation}
          </p>
          <p className="mt-3 border-t border-border pt-3 text-sm leading-relaxed text-ink" data-summary="true">
            {summary}
          </p>
        </article>

        <p className="mt-6 text-sm leading-relaxed text-ink-muted">
          For patient education and bedside discussion; not individualized medical advice.
        </p>
      </main>
    </PatientEducationShell>
  );
}
