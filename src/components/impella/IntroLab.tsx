import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { RotateCcw } from "lucide-react";
import {
  advanceSandbox,
  applySandboxControl,
  applySandboxMode,
  createInitialState,
  deviceName,
  explainImpellaChange,
  projectPhysiology,
  sandboxCase,
  type AicScreen,
  type ChangeNote,
  type ImpellaMode,
  type ImpellaState,
} from "@/lib/impella";
import { ChangeScreen } from "@/components/ChangeScreen";
import { Bedside, type BedTab } from "@/components/device/Bedside";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AicConsole } from "./AicConsole";
import { TrendStrip } from "./TrendStrip";
import { VitalsPanel } from "./VitalsPanel";

const DEVICES: { id: ImpellaMode; label: string }[] = [
  { id: "CP", label: "CP" },
  { id: "5.5", label: "5.5" },
  { id: "RP", label: "RP" },
];

const IDLE =
  "Turn a knob. This screen names the change and where it shows — AIC waveforms, flow, MAP, CPO.";

function modeOf(state: ImpellaState): ImpellaMode {
  const t = state.text.mode;
  if (t === "5.5" || t === "RP" || t === "ecmella" || t === "CP") return t;
  return "CP";
}

function modeTone(mode: ImpellaMode) {
  if (mode === "RP") return "warn" as const;
  if (mode === "5.5") return "ok" as const;
  return "info" as const;
}

export function IntroLab() {
  const [state, setState] = useState<ImpellaState>(() => createInitialState(sandboxCase));
  const [tab, setTab] = useState<BedTab>("device");
  const [note, setNote] = useState<ChangeNote | null>(null);
  const [muted, setMuted] = useState(false);
  const [aicScreen, setAicScreen] = useState<AicScreen>("placement");

  const stateRef = useRef(state);
  stateRef.current = state;
  const dragRef = useRef<{ key: string; from: ImpellaState; committed: boolean } | null>(null);
  const timerRef = useRef<number>(0);

  const device = modeOf(state);

  useEffect(() => {
    const id = window.setInterval(() => {
      setState((s) => advanceSandbox(sandboxCase, s));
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
    setMuted(false);
    setAicScreen("placement");
  }

  function publishNote(key: string, from: ImpellaState, live: ImpellaState) {
    setNote(explainImpellaChange(key, from, projectPhysiology(sandboxCase, live)));
  }

  function onPLevel(next: number) {
    window.clearTimeout(timerRef.current);
    const from = stateRef.current;
    if (Math.round(from.values.pLevel ?? 0) === next) return;
    const live = applySandboxControl(from, sandboxCase, "pLevel", next);
    dragRef.current = { key: "pLevel", from, committed: true };
    setState(live);
    publishNote("pLevel", from, live);
  }

  function onDevice(mode: ImpellaMode) {
    window.clearTimeout(timerRef.current);
    const from = stateRef.current;
    if (modeOf(from) === mode) return;
    const live = applySandboxMode(from, sandboxCase, mode);
    dragRef.current = { key: "mode", from, committed: true };
    setState(live);
    publishNote("mode", from, live);
  }

  return (
    <div className="mx-auto max-w-7xl px-4 pb-36 pt-4 lg:pb-8">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Link to="/impella" className="text-sm text-ink-muted hover:text-ink">
          Cases
        </Link>
        <span className="text-ink-muted">/</span>
        <h1 className="text-base font-medium text-ink sm:text-lg">Introductory session</h1>
        <Badge tone="ok">Stable patient</Badge>
        <Badge tone={modeTone(device)}>{deviceName(device)}</Badge>
        <span className="hidden font-mono text-2xs text-subtle sm:inline">inlet seated · filling</span>
        <Button type="button" variant="ghost" size="sm" className="ml-auto" onClick={reset}>
          <RotateCcw className="size-4" />
          Reset
        </Button>
      </div>

      <Bedside
        tab={tab}
        onTab={setTab}
        tabs={[
          { id: "device", label: "AIC" },
          { id: "patient", label: "Patient" },
          { id: "orders", label: "Practice" },
        ]}
        device={
          <AicConsole
            state={state}
            mode={device}
            disabled={false}
            muted={muted}
            screen={aicScreen}
            onScreen={setAicScreen}
            onMute={() => setMuted((v) => !v)}
            onPLevel={onPLevel}
          />
        }
        patient={
          <div className="space-y-3">
            <VitalsPanel state={state} compact />
            <TrendStrip state={state} />
          </div>
        }
        orders={
          <div className="space-y-3">
            <ChangeScreen note={note} idle={IDLE} />
            <div className="rounded-2xl border border-border bg-surface p-3 shadow-sm">
              <ModeRow mode={device} onMode={onDevice} />
            </div>
          </div>
        }
        casePanel={null}
      />
    </div>
  );
}

function ModeRow({ mode, onMode }: { mode: ImpellaMode; onMode: (m: ImpellaMode) => void }) {
  return (
    <div>
      <p className="mb-2 font-mono text-2xs uppercase tracking-widest text-subtle">Device</p>
      <div className="flex gap-1 rounded-full bg-elevated p-1">
        {DEVICES.map((m) => (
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

