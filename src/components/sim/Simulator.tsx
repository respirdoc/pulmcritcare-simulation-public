import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { CheckCircle2, HelpCircle, RotateCcw, XCircle } from "lucide-react";
import {
  actions,
  applyAction,
  advanceTick,
  completeGuided,
  createInitialState,
  goalProgress,
  requestHelp,
  circuitName,
  caseScenario,
  explainEcmoAction,
  projectPhysiology,
  type SimCase,
  type SimState,
} from "@/lib/sim";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { arrestAlarmFromState, useMonitorAlarm } from "@/lib/monitor-alarm";
import { ChangeScreen, type ChangeNote } from "@/components/ChangeScreen";
import { Bedside, type BedTab } from "@/components/device/Bedside";
import { OrderPad } from "@/components/device/OrderPad";
import { CardiohelpScreen } from "./CardiohelpScreen";
import { CircuitDiagram } from "./CircuitDiagram";
import { PatientMonitor } from "./PatientMonitor";
import { TrendStrip } from "./TrendStrip";

type Phase = "brief" | "assess" | "intervene" | "synthesize" | "play";

export function Simulator({ caseDef }: { caseDef: SimCase }) {
  const [state, setState] = useState<SimState>(() => createInitialState(caseDef));
  const [phase, setPhase] = useState<Phase>("brief");
  const [tab, setTab] = useState<BedTab>("device");
  const [picked, setPicked] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [debriefOpen, setDebriefOpen] = useState(true);
  const [muted, setMuted] = useState(false);
  const [lastEffect, setLastEffect] = useState<ChangeNote | null>(null);

  useEffect(() => {
    const fresh = createInitialState(caseDef);
    setState(fresh);
    setLastEffect(null);
    setPhase("brief");
    setTab("device");
    setPicked(null);
    setFeedback(null);
    setDebriefOpen(true);
    setMuted(false);
  }, [caseDef]);

  useEffect(() => {
    if (phase !== "play" || state.outcome !== "playing") return;
    const id = window.setInterval(() => {
      setState((s) => advanceTick(caseDef, s));
    }, 1200);
    return () => window.clearInterval(id);
  }, [caseDef, phase, state.outcome]);

  const goals = useMemo(() => goalProgress(state, caseDef), [state, caseDef]);
  const playing = phase === "play" && state.outcome === "playing";
  const done = state.outcome !== "playing" && phase !== "brief";
  const crisis = arrestAlarmFromState({
    alarms: state.alarms,
    arrested: state.arrested,
    outcome: playing ? "playing" : state.outcome,
    map: state.values.map,
  });
  useMonitorAlarm(playing && crisis.active, crisis.level, muted);
  const liveHybrid =
    caseDef.config === "vav" ||
    caseDef.config === "vva" ||
    !!state.flags.vavMode ||
    !!state.flags.vvaMode;

  useEffect(() => {
    if (state.outcome !== "playing") setDebriefOpen(true);
  }, [state.outcome]);

  useEffect(() => {
    if (!done || !debriefOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDebriefOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [done, debriefOpen]);

  function commit(id: string) {
    setState((current) => {
      const next = applyAction(caseDef, current, id);
      const projected = projectPhysiology(next, 6, 1);
      setLastEffect(explainEcmoAction(id, current, projected, next.log.slice(current.log.length)));
      return next;
    });
  }

  function reset() {
    const fresh = createInitialState(caseDef);
    setState(fresh);
    setLastEffect(null);
    setPhase("brief");
    setPicked(null);
    setFeedback(null);
    setDebriefOpen(true);
    setMuted(false);
  }

  function submitGuided() {
    if (picked === null) return;
    const q = caseDef.guided[phase as "assess" | "intervene" | "synthesize"];
    if (picked === q.answer) {
      setFeedback(null);
      setPicked(null);
      if (phase === "assess") setPhase("intervene");
      else if (phase === "intervene") setPhase("synthesize");
      else {
        setState((s) => completeGuided(caseDef, s));
        setPhase("play");
        setTab("device");
      }
    } else {
      setFeedback("Not the best answer — reread the handover and console clues.");
      setState((s) => ({ ...s, score: Math.max(0, s.score - 6) }));
    }
  }

  const mm = String(Math.floor(state.timeSec / 60)).padStart(2, "0");
  const ss = String(Math.floor(state.timeSec % 60)).padStart(2, "0");

  return (
    <div className={cn("mx-auto max-w-7xl px-4 pt-4", phase === "brief" ? "pb-8" : "pb-36 lg:pb-8")}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Link to="/ecmo" className="text-sm text-ink-muted hover:text-ink">
          Cases
        </Link>
        <span className="text-ink-muted">/</span>
        <h1 className="text-base font-medium text-ink sm:text-lg">{caseDef.title}</h1>
        <Badge
          tone={
            caseDef.config === "vav" || caseDef.config === "vva"
              ? "warn"
              : caseDef.mode === "VA"
                ? "crit"
                : "info"
          }
        >
          {circuitName(caseDef)}
        </Badge>
        <Badge tone="neutral">{caseDef.difficulty}</Badge>
        <span className="ml-auto font-mono text-sm tabular text-ink-muted">
          {mm}:{ss}
        </span>
        <span className="font-mono text-sm tabular text-ink-muted">Score {state.score}</span>
        {phase !== "brief" ? (
          <>
            <Button type="button" variant="secondary" size="sm" disabled={!playing} onClick={() =>
              setState((current) => {
                const next = requestHelp(current, caseDef);
                const added = next.log.slice(current.log.length);
                setLastEffect({
                  title: "Hint",
                  body: added.join(" ") || "No further hint.",
                  watch: "Use it, then watch the patient.",
                  deltas: [],
                });
                return next;
              })
            }>
              <HelpCircle className="size-4" />
              Help
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={reset}>
              <RotateCcw className="size-4" />
              Reset
            </Button>
          </>
        ) : null}
      </div>

      {state.arrested && phase === "play" && state.outcome === "playing" && (
        <div className="mb-3 rounded-sm border border-crit bg-crit/15 px-4 py-3 alarm-pulse">
          <p className="font-mono text-sm font-semibold uppercase tracking-wide text-crit">
            Code blue · {state.arrestRhythm.toUpperCase()}
          </p>
          <p className="mt-1 text-sm text-ink">
            {state.arrestReason}. Restore the circuit and start CPR — you have a short window for
            ROSC.
          </p>
        </div>
      )}

      {phase === "brief" ? (
        <Briefing
          caseDef={caseDef}
          onGuided={() => {
            setPhase("assess");
            setTab("case");
          }}
          onFree={() => {
            setPhase("play");
            setTab("device");
          }}
        />
      ) : (
        <>
          <Bedside
            tab={tab}
            onTab={setTab}
            tabs={[
              { id: "device", label: "Pump" },
              { id: "patient", label: "Patient" },
              { id: "orders", label: "Actions" },
              { id: "case", label: "Case" },
            ]}
            nudge={phase !== "play" ? "A question is waiting on Case" : undefined}
            device={
              <div className="space-y-3">
                <CircuitDiagram compact state={state} mode={caseDef.mode} config={caseDef.config} />
                <CardiohelpScreen
                  state={state}
                  disabled={!playing}
                  muted={muted}
                  onMute={() => setMuted((v) => !v)}
                  onAction={commit}
                />
              </div>
            }
            patient={
              <div className="space-y-3">
                <PatientMonitor
                  state={state}
                  mode={caseDef.mode}
                  hybrid={liveHybrid}
                  disabled={!playing}
                  onAction={commit}
                />
                <TrendStrip state={state} />
              </div>
            }
            orders={
              <div className="space-y-3">
                <ChangeScreen
                  note={lastEffect}
                  idle="Make a move. This note explains what it does and what changed on the patient."
                />
                {phase === "play" ? (
                  <OrderPad
                    actions={actions.filter((action) => {
                      if (action.id === "vav_config") return caseDef.mode === "VA" && !liveHybrid;
                      if (action.id === "vva_config")
                        return caseDef.mode === "VV" && !liveHybrid && caseDef.config !== "avalon";
                      if (action.id === "gate_tighten" || action.id === "gate_ease") return liveHybrid;
                      if (action.id === "lv_unload" || action.id === "distal_perfusion")
                        return caseDef.mode === "VA" || liveHybrid;
                      return true;
                    })}
                    hide={["rpm_up", "rpm_down", "fdo2_up", "fdo2_down", "sweep_up", "sweep_down"]}
                    disabled={!playing}
                    onAction={commit}
                  />
                ) : (
                  <p className="rounded-2xl border border-border bg-surface p-4 text-sm text-muted">
                    Pump controls unlock after the questions. The case tab has the next one.
                  </p>
                )}
              </div>
            }
            casePanel={
              <div className="space-y-3">
                <StemCard caseDef={caseDef} goals={goals} />
                {phase !== "play" ? (
                  <GuidedCard
                    caseDef={caseDef}
                    phase={phase as "assess" | "intervene" | "synthesize"}
                    picked={picked}
                    feedback={feedback}
                    onPick={setPicked}
                    onSubmit={submitGuided}
                  />
                ) : null}
              </div>
            }
          />
        </>
      )}

      {done && !debriefOpen && (
        <button
          type="button"
          onClick={() => setDebriefOpen(true)}
          className={cn(
            "mb-3 flex w-full items-center justify-between gap-3 rounded-sm border px-4 py-2.5 text-left",
            state.outcome === "success"
              ? "border-ok/40 bg-ok/10"
              : "border-crit/40 bg-crit/10",
          )}
        >
          <span className="text-sm font-medium">
            {state.outcome === "success" ? "Case complete — stabilized" : "Case complete — failed"}
          </span>
          <span className="text-sm text-primary">Open debrief</span>
        </button>
      )}

      {done && debriefOpen && (
        <Debrief
          caseDef={caseDef}
          state={state}
          onReset={reset}
          onDismiss={() => setDebriefOpen(false)}
        />
      )}
    </div>
  );
}

function Briefing({
  caseDef,
  onGuided,
  onFree,
}: {
  caseDef: SimCase;
  onGuided: () => void;
  onFree: () => void;
}) {
  const scenario = caseScenario(caseDef);
  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-7">
      <div className="flex flex-wrap gap-2">
        <Badge
          tone={
            caseDef.config === "vav" || caseDef.config === "vva"
              ? "warn"
              : caseDef.mode === "VA"
                ? "crit"
                : "info"
          }
        >
          {circuitName(caseDef)}-ECMO
        </Badge>
        <Badge tone="neutral">{caseDef.difficulty}</Badge>
        <Badge tone="neutral">{caseDef.durationMin} min</Badge>
      </div>
      <h2 className="mt-4 text-xl font-semibold tracking-tight text-balance">{caseDef.title}</h2>

      <div className="mt-5 rounded-2xl border border-primary-100 bg-primary-25 px-4 py-4 sm:px-5">
        <p className="text-2xs font-semibold uppercase tracking-widest text-primary-700">Handover</p>
        <p className="mt-2 text-sm leading-relaxed text-pretty text-fg">{scenario}</p>
      </div>

      <p className="mt-4 text-sm leading-relaxed text-muted">
        Uncorrected hypoxemia, shock, or a dead circuit progresses to pre-arrest, then a code.
      </p>

      <div className="mt-5">
        <p className="font-mono text-2xs uppercase tracking-widest text-subtle">Goals</p>
        <ul className="mt-2 space-y-1.5">
          {caseDef.goals.checks.map((g) => (
            <li key={g.label} className="text-sm text-fg">
              <span className="text-subtle">· </span>
              {g.label}
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-6 flex flex-col gap-2 sm:flex-row">
        <Button type="button" onClick={onGuided} className="sm:flex-1">
          Guided (3 questions)
        </Button>
        <Button type="button" variant="secondary" onClick={onFree} className="sm:flex-1">
          Free play
        </Button>
      </div>
    </div>
  );
}

function StemCard({
  caseDef,
  goals,
}: {
  caseDef: SimCase;
  goals: ReturnType<typeof goalProgress>;
}) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5">
      <h2 className="text-2xs font-semibold uppercase tracking-widest text-primary-700">Handover</h2>
      <p className="mt-2 text-sm leading-relaxed text-pretty text-fg">{caseScenario(caseDef)}</p>
      <ul className="mt-4 space-y-1.5">
        {goals.map((g) => (
          <li key={g.label} className="flex items-start gap-2 text-sm">
            <span
              className={cn("mt-1 size-1.5 shrink-0 rounded-full", g.met ? "bg-ok" : "bg-subtle")}
            />
            <span className={g.met ? "text-ok" : "text-fg"}>{g.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function GuidedCard({
  caseDef,
  phase,
  picked,
  feedback,
  onPick,
  onSubmit,
}: {
  caseDef: SimCase;
  phase: "assess" | "intervene" | "synthesize";
  picked: number | null;
  feedback: string | null;
  onPick: (n: number) => void;
  onSubmit: () => void;
}) {
  const q = caseDef.guided[phase];
  const label =
    phase === "assess" ? "1 · Assess" : phase === "intervene" ? "2 · Intervene" : "3 · Synthesize";
  return (
    <div className="rounded-2xl border border-primary-100 bg-surface p-4 shadow-sm sm:p-5">
      <p className="text-2xs font-semibold uppercase tracking-widest text-primary-700">{label}</p>
      <h2 className="mt-2 text-sm font-medium leading-snug">{q.prompt}</h2>
      <div className="mt-3 space-y-1.5">
        {q.choices.map((c, i) => (
          <button
            key={c}
            type="button"
            onClick={() => onPick(i)}
            className={cn(
              "flex min-h-11 w-full rounded-xl border px-3 py-2 text-left text-sm",
              picked === i
                ? "border-primary-200 bg-primary-25 text-ink"
                : "border-border bg-surface text-ink-muted hover:border-primary-200 hover:bg-primary-25 hover:text-ink",
            )}
          >
            {c}
          </button>
        ))}
      </div>
      {feedback && <p className="mt-3 text-sm text-warn">{feedback}</p>}
      <Button type="button" className="mt-4 w-full" disabled={picked === null} onClick={onSubmit}>
        Confirm
      </Button>
    </div>
  );
}

function Debrief({
  caseDef,
  state,
  onReset,
  onDismiss,
}: {
  caseDef: SimCase;
  state: SimState;
  onReset: () => void;
  onDismiss: () => void;
}) {
  const ok = state.outcome === "success";
  return (
    <div
      className="debrief-backdrop fixed inset-0 z-50 flex items-end justify-center bg-ink/45 p-4 backdrop-blur-sm sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="debrief-title"
      onClick={onDismiss}
    >
      <div
        className={cn(
          "debrief-card max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-2xl border bg-surface p-5 shadow-xl sm:p-6",
          ok ? "border-ok/30" : "border-crit/30",
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          {ok ? (
            <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-ok" />
          ) : (
            <XCircle className="mt-0.5 size-6 shrink-0 text-crit" />
          )}
          <div className="min-w-0 flex-1">
            <p className="font-mono text-2xs uppercase tracking-widest text-primary">
              Case complete
            </p>
            <h2 id="debrief-title" className="mt-1 text-xl font-semibold tracking-tight">
              {ok ? "Stabilized" : "Case failed"}
            </h2>
          </div>
        </div>

        <p className="mt-4 text-sm">
          <span className="text-muted">Diagnosis · </span>
          {caseDef.debrief.diagnosis}
        </p>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-muted">
          {caseDef.debrief.teaching.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-subtle">Key moves: {caseDef.debrief.keys.join(" · ")}</p>
        <p className="mt-1 font-mono text-xs text-subtle">Score {state.score}</p>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <Button type="button" onClick={onReset} className="sm:flex-1">
            <RotateCcw className="size-4" />
            Retry case
          </Button>
          <Link to="/ecmo" className="sm:flex-1">
            <Button type="button" variant="secondary" className="w-full">
              Back to cases
            </Button>
          </Link>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="mt-3 w-full py-2 text-center text-sm text-muted hover:text-fg"
        >
          Keep reviewing the console
        </button>
      </div>
    </div>
  );
}
