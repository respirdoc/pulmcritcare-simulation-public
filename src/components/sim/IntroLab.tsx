import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { RotateCcw } from "lucide-react";
import {
  advanceSandbox,
  applySandboxControl,
  applySandboxMode,
  createInitialState,
  explainEcmoChange,
  projectPhysiology,
  sandboxCase,
  type ChangeNote,
  type SimState,
} from "@/lib/sim";
import { ChangeScreen } from "@/components/ChangeScreen";
import { Bedside, type BedTab } from "@/components/device/Bedside";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CardiohelpScreen } from "./CardiohelpScreen";
import { CircuitDiagram } from "./CircuitDiagram";
import { PatientMonitor } from "./PatientMonitor";
import { TrendStrip } from "./TrendStrip";
type Circuit = "VV" | "VA";

const CIRCUITS: { id: Circuit; label: string }[] = [
  { id: "VV", label: "VV" },
  { id: "VA", label: "VA" },
];

const IDLE =
  "Turn a knob. This screen names the change and where it shows — circuit flow, gases, vitals.";

export function IntroLab() {
  const [state, setState] = useState<SimState>(() => createInitialState(sandboxCase));
  const [tab, setTab] = useState<BedTab>("device");
  const [note, setNote] = useState<ChangeNote | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;
  const dragRef = useRef<{ key: string; from: SimState; committed: boolean } | null>(null);
  const timerRef = useRef<number>(0);

  const circuit: Circuit = state.flags.vaMode ? "VA" : "VV";

  useEffect(() => {
    const id = window.setInterval(() => {
      setState((s) => advanceSandbox(s));
    }, 1200);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    return () => window.clearTimeout(timerRef.current);
  }, []);

  function reset() {
    window.clearTimeout(timerRef.current);
    dragRef.current = null;
    setState(createInitialState(sandboxCase));
    setNote(null);
  }

  function publishNote(key: string, from: SimState, live: SimState) {
    setNote(explainEcmoChange(key, from, projectPhysiology(live)));
  }

  function onControl(key: string, value: number) {
    setState((s) => {
      if (!dragRef.current || dragRef.current.key !== key || dragRef.current.committed) {
        dragRef.current = { key, from: s, committed: false };
      }
      return applySandboxControl(s, key, value);
    });
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      const drag = dragRef.current;
      if (!drag || drag.committed) return;
      publishNote(drag.key, drag.from, stateRef.current);
      drag.committed = true;
    }, 280);
  }

  function onPump(id: string) {
    const steps: Record<string, [string, number]> = {
      rpm_up: ["rpm", 200],
      rpm_down: ["rpm", -200],
      fdo2_up: ["fdo2", 0.1],
      fdo2_down: ["fdo2", -0.1],
      sweep_up: ["sweep", 1],
      sweep_down: ["sweep", -1],
    };
    const step = steps[id];
    if (!step) return;
    onControl(step[0], (stateRef.current.values[step[0]] ?? 0) + step[1]);
  }

  function onCircuit(next: Circuit) {
    window.clearTimeout(timerRef.current);
    const from = stateRef.current;
    if ((from.flags.vaMode ? "VA" : "VV") === next) return;
    const live = applySandboxMode(from, next);
    dragRef.current = { key: "mode", from, committed: true };
    setState(live);
    publishNote("mode", from, live);
  }

  return (
    <div className="mx-auto max-w-7xl px-4 pb-36 pt-4 lg:pb-8">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Link to="/ecmo" className="text-sm text-ink-muted hover:text-ink">
          Cases
        </Link>
        <span className="text-ink-muted">/</span>
        <h1 className="text-base font-medium text-ink sm:text-lg">Introductory session</h1>
        <Badge tone="ok">Stable patient</Badge>
        <Badge tone={circuit === "VA" ? "crit" : "info"}>{circuit}-ECMO</Badge>
        <span className="hidden font-mono text-2xs text-subtle sm:inline">no pathology</span>
        <Button type="button" variant="ghost" size="sm" className="ml-auto" onClick={reset}>
          <RotateCcw className="size-4" />
          Reset
        </Button>
      </div>

      <Bedside
        tab={tab}
        onTab={setTab}
        tabs={[
          { id: "device", label: "Pump" },
          { id: "patient", label: "Patient" },
          { id: "orders", label: "Practice" },
        ]}
        device={
          <div className="space-y-3">
            <CircuitDiagram compact state={state} mode={circuit} />
            <CardiohelpScreen state={state} disabled={false} onAction={onPump} />
          </div>
        }
        patient={
          <div className="space-y-3">
            <PatientMonitor
              state={state}
              mode={circuit}
              hybrid={false}
              disabled
              onAction={() => undefined}
            />
            <TrendStrip state={state} />
          </div>
        }
        orders={
          <div className="space-y-3">
            <ChangeScreen note={note} idle={IDLE} />
            <div className="rounded-2xl border border-border bg-surface p-3 shadow-sm">
              <ModeRow mode={circuit} onMode={onCircuit} />
            </div>
          </div>
        }
        casePanel={null}
      />
    </div>
  );
}

function ModeRow({ mode, onMode }: { mode: Circuit; onMode: (m: Circuit) => void }) {
  return (
    <div>
      <p className="mb-2 font-mono text-2xs uppercase tracking-widest text-subtle">Circuit</p>
      <div className="flex gap-1 rounded-full bg-elevated p-1">
        {CIRCUITS.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => onMode(m.id)}
            className={cn(
              "h-10 flex-1 rounded-full text-sm font-medium",
              mode === m.id ? "bg-surface text-ink shadow-sm" : "text-ink-muted",
            )}
          >
            {m.label}
          </button>
        ))}
      </div>
    </div>
  );
}


