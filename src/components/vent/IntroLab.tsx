import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { RotateCcw } from "lucide-react";
import {
  advanceSandbox,
  applySandboxControl,
  applySandboxMode,
  createInitialState,
  explainVentChange,
  modeName,
  projectPhysiology,
  sandboxCase,
  type ChangeNote,
  type VentMode,
  type VentState,
} from "@/lib/vent";
import { ChangeScreen } from "@/components/ChangeScreen";
import { Bedside, type BedTab } from "@/components/device/Bedside";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { VentConsole, type VentScreen } from "./VentConsole";
import { VitalsPanel } from "./VitalsPanel";

export function IntroLab() {
  const [state, setState] = useState<VentState>(() => createInitialState(sandboxCase));
  const [muted, setMuted] = useState(false);
  const [screen, setScreen] = useState<VentScreen>("scalars");
  const [tab, setTab] = useState<BedTab>("device");
  const [note, setNote] = useState<ChangeNote | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;
  const dragRef = useRef<{ key: string; from: VentState; committed: boolean } | null>(null);
  const timerRef = useRef<number>(0);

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
    setMuted(false);
    setScreen("scalars");
    setNote(null);
  }

  function publishNote(key: string, from: VentState, live: VentState) {
    const projected = projectPhysiology(sandboxCase, live);
    setNote(explainVentChange(key, from, projected));
  }

  function onControl(key: string, value: number) {
    setState((s) => {
      if (!dragRef.current || dragRef.current.key !== key || dragRef.current.committed) {
        dragRef.current = { key, from: s, committed: false };
      }
      return applySandboxControl(s, sandboxCase, key, value);
    });
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      const drag = dragRef.current;
      if (!drag || drag.committed) return;
      publishNote(drag.key, drag.from, stateRef.current);
      drag.committed = true;
    }, 280);
  }

  function onConsole(id: string) {
    if (id === "mode_vc") return onMode("VC");
    if (id === "mode_pc") return onMode("PC");
    if (id === "mode_psv") return onMode("PSV");
    if (id === "insp_hold" || id === "exp_hold") {
      const hold = id === "insp_hold";
      setState((s) => ({ ...s, flags: { ...s.flags, inspHold: hold || s.flags.inspHold, expHold: !hold || s.flags.expHold } }));
      setNote({
        title: hold ? "Inspiratory hold" : "Expiratory hold",
        body: hold
          ? "No-flow pause at the end of inspiration. The pressure that remains is Pplat. Driving pressure is Pplat minus total PEEP."
          : "No-flow pause at the end of expiration. The pressure above set PEEP is auto-PEEP.",
        watch: hold ? "Pplat and driving pressure on the measured column." : "Auto-PEEP on the measured column.",
        deltas: [],
      });
      return;
    }
    const steps: Record<string, [string, number]> = {
      vt_up: ["vt", 50],
      vt_down: ["vt", -50],
      rr_up: ["rr", 2],
      rr_down: ["rr", -2],
      fio2_up: ["fio2", 0.1],
      fio2_down: ["fio2", -0.1],
      peep_up: ["peep", 2],
      peep_down: ["peep", -2],
      flow_up: ["flowLpm", 10],
      flow_down: ["flowLpm", -10],
      ti_up: ["ti", 0.15],
      ti_down: ["ti", -0.15],
      pc_up: ["pc", 2],
      pc_down: ["pc", -2],
      ps_up: ["ps", 2],
      ps_down: ["ps", -2],
      trigger_sens: ["trigger", -0.5],
      trigger_desens: ["trigger", 0.8],
    };
    const step = steps[id];
    if (!step) return;
    const current = stateRef.current.values[step[0]] ?? 0;
    onControl(step[0], current + step[1]);
  }

  function onMode(mode: VentMode) {
    window.clearTimeout(timerRef.current);
    const from = stateRef.current;
    if ((from.text.mode ?? "VC") === mode) return;
    const next = applySandboxMode(from, sandboxCase, mode);
    dragRef.current = { key: "mode", from, committed: true };
    setState(next);
    publishNote("mode", from, next);
  }

  return (
    <div className="mx-auto max-w-7xl px-4 pb-36 pt-4 lg:pb-8">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Link to="/vent" className="text-sm text-ink-muted hover:text-ink">
          Cases
        </Link>
        <span className="text-ink-muted">/</span>
        <h1 className="text-base font-medium text-ink sm:text-lg">Introductory session</h1>
        <Badge tone="ok">Stable patient</Badge>
        <Badge tone="info">{modeName(state.text.mode ?? "VC")}</Badge>
        <span className="hidden font-mono text-2xs text-subtle sm:inline">70 kg PBW · no pathology</span>
        <Button type="button" variant="ghost" size="sm" className="ml-auto" onClick={reset}>
          <RotateCcw className="size-4" />
          Reset
        </Button>
      </div>

      <Bedside
        tab={tab}
        onTab={setTab}
        tabs={[
          { id: "device", label: "Servo" },
          { id: "patient", label: "Patient" },
          { id: "orders", label: "Effect" },
        ]}
        device={
          <VentConsole
            state={state}
            muted={muted}
            screen={screen}
            disabled={false}
            onScreen={setScreen}
            onMute={() => setMuted((v) => !v)}
            onAction={onConsole}
          />
        }
        patient={<VitalsPanel state={state} compact />}
        orders={
          <ChangeScreen
            note={note}
            idle="Turn a knob. This screen names the change and where it shows — scalars, loops, gases, vitals."
          />
        }
        casePanel={null}
      />
    </div>
  );
}

