import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PhPressureWorkload } from "@/components/patient-education/PhPressureWorkload";
import { PulmonaryVascularLanesDiagram } from "@/components/patient-education/PulmonaryVascularLanesDiagram";
import { PatientEducationShell } from "@/components/patient-education/PatientEducationShell";
import { SegmentedControl } from "@/components/patient-education/SegmentedControl";
import {
  CirculationEngine,
  FLOW_COPY,
  FLOW_DEMANDS,
  MODE_COPY,
  PH_MODES,
  calloutsFor,
  demandFromControls,
  explainCirculation,
  type CirculationControls,
  type CirculationSnapshot,
  type FlowDemand,
  type PhMode,
} from "@/lib/patient-education";
import { surfaceCardClass } from "@/lib/card";
import { cn } from "@/lib/utils";

const INITIAL_CONTROLS: CirculationControls = {
  mode: "normal",
  demand: 0,
};

export function PulmonaryHypertensionPage() {
  const engineRef = useRef<CirculationEngine | null>(null);
  if (!engineRef.current) engineRef.current = new CirculationEngine(INITIAL_CONTROLS);

  const [controls, setControls] = useState<CirculationControls>(INITIAL_CONTROLS);
  const [playing, setPlaying] = useState(true);
  const [snapshot, setSnapshot] = useState<CirculationSnapshot>(() => engineRef.current!.snapshot());

  const demandMode = demandFromControls(controls.demand);
  const explanation = explainCirculation(controls, snapshot);
  const callouts = calloutsFor(controls, snapshot);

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
    setSnapshot(engineRef.current!.snapshot());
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
      setSnapshot(engine.step(dt));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  function applyMode(mode: PhMode) {
    setControls((current) => ({ ...current, mode }));
  }

  function applyDemand(demand: FlowDemand) {
    setControls((current) => ({ ...current, demand: demand === "exertion" ? 1 : 0 }));
  }

  return (
    <PatientEducationShell crumb="Pulmonary Hypertension">
      <main
        className="mx-auto max-w-6xl px-4 pb-12 pt-3"
        data-education-page="pulmonary-hypertension"
        data-scenario={controls.mode}
        data-demand={demandMode}
        data-mpap={snapshot.hemo.mPap.toFixed(1)}
        data-pawp={snapshot.hemo.pawp.toFixed(1)}
      >
        <div className="flex flex-col lg:h-[calc(100dvh-5.25rem)]">
        <h1 className="max-w-3xl text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          Why the right heart works harder when lung vessels narrow
        </h1>
        <p className="mt-2 max-w-3xl text-base leading-relaxed text-ink-muted">
          Blood from the right heart travels through the lungs in many small vessel
          lanes, then leaves through the left heart. When those lanes stay open and
          the exit is clear, pressure stays low. If lanes narrow, or the left heart
          backs up, pressure rises and the right heart has to work harder.
        </p>

        <SegmentedControl
          className="mt-4"
          columns={4}
          ariaLabel="Circulation pattern"
          value={controls.mode}
          onChange={applyMode}
          options={PH_MODES.map((id) => ({
            value: id,
            label: MODE_COPY[id].label,
            attrs: { "data-scenario-button": id },
          }))}
        />

        <SegmentedControl
          className="mt-2"
          ariaLabel="Blood flow demand"
          value={demandMode}
          onChange={applyDemand}
          options={FLOW_DEMANDS.map((id) => ({
            value: id,
            label: FLOW_COPY[id].label,
            attrs: { "data-demand-button": id },
          }))}
        />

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
          <label className={cn(surfaceCardClass, "flex min-h-11 flex-1 flex-col justify-center gap-1 px-4 py-1.5")}>
            <span className="flex items-center justify-between text-sm font-medium text-ink">
              Blood flow / exertion
              <span className="font-mono text-xs text-ink-muted">{snapshot.hemo.co.toFixed(1)} L/min</span>
            </span>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={Math.round(controls.demand * 100)}
              onChange={(event) => {
                const demand = Number(event.target.value) / 100;
                setControls((current) => ({ ...current, demand }));
              }}
              className="pace-slider h-8 w-full"
              aria-label="Blood flow and exertion"
              data-demand-slider="true"
            />
          </label>
        </div>

        <section className="mt-3 grid gap-3 lg:min-h-0 lg:flex-1 lg:grid-cols-2" data-education-visuals="true">
          <PulmonaryVascularLanesDiagram snapshot={snapshot} />
          <PhPressureWorkload snapshot={snapshot} />
        </section>
        </div>

        <article className={cn(surfaceCardClass, "mt-4 p-4")}>
          <h2 className="text-sm font-semibold text-ink">What you are seeing</h2>
          <p className="mt-2 text-base leading-relaxed text-ink" data-explanation="true">
            {explanation}
          </p>
          <p className="mt-3 border-t border-border pt-3 text-sm leading-relaxed text-ink">
            {MODE_COPY[controls.mode].analogy}
          </p>
        </article>

        <section className="mt-4 grid gap-3 sm:grid-cols-3">
          <Callout title="In the vessels" body={callouts.vessels} />
          <Callout title="Breathing and energy" body={callouts.breath} />
          <Callout title="What it means for the heart" body={callouts.heart} />
        </section>

        <p className="mt-6 text-sm leading-relaxed text-ink-muted">
          For patient education and bedside discussion; not individualized medical advice.
        </p>
      </main>
    </PatientEducationShell>
  );
}

function Callout({ title, body }: { title: string; body: string }) {
  return (
    <article className={cn(surfaceCardClass, "p-4")}>
      <h2 className="text-sm font-semibold text-ink">{title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-ink">{body}</p>
    </article>
  );
}
