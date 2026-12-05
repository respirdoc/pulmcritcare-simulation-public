import { clampVitals, evaluateArrest, settlePhysiology } from "./physiology";
import type { CaseGoals, Outcome, SimCase, SimState } from "./types";

function checkOp(
  actual: number | boolean | undefined,
  op: string,
  value?: number,
  value2?: number,
): boolean {
  if (op === "true") return actual === true;
  if (op === "false") return actual === false;
  if (typeof actual !== "number" || value === undefined) return false;
  switch (op) {
    case "gte":
      return actual >= value;
    case "lte":
      return actual <= value;
    case "eq":
      return Math.abs(actual - value) < 0.05;
    case "between":
      return actual >= value && actual <= (value2 ?? value);
    default:
      return false;
  }
}

function getKey(state: SimState, key: string): number | boolean | undefined {
  if (key in state.flags) return state.flags[key];
  if (key in state.values) return state.values[key];
  return undefined;
}

export function evaluateGoals(state: SimState, goals: CaseGoals) {
  for (const fail of goals.failChecks ?? []) {
    if (checkOp(getKey(state, fail.key), fail.op, fail.value, fail.value2)) {
      return { success: false, failed: true, failReason: fail.label };
    }
  }
  const allOk = goals.checks.every((c) =>
    checkOp(getKey(state, c.key), c.op, c.value, c.value2),
  );
  return { success: allOk, failed: false };
}

function merge(state: SimState, partial: Partial<SimState> | null): SimState {
  if (!partial) return state;
  return {
    ...state,
    values: { ...state.values, ...(partial.values ?? {}) },
    flags: { ...state.flags, ...(partial.flags ?? {}) },
    text: { ...state.text, ...(partial.text ?? {}) },
    alarms: partial.alarms ?? state.alarms,
    log: partial.log ?? state.log,
    helpLevel: partial.helpLevel ?? state.helpLevel,
    outcome: partial.outcome ?? state.outcome,
    tick: partial.tick ?? state.tick,
    score: partial.score ?? state.score,
    actionsTaken: partial.actionsTaken ?? state.actionsTaken,
    timeSec: partial.timeSec ?? state.timeSec,
    recircFrac: partial.recircFrac ?? state.recircFrac,
    history: partial.history ?? state.history,
    instabilitySec: partial.instabilitySec ?? state.instabilitySec,
    arrested: partial.arrested ?? state.arrested,
    arrestRhythm: partial.arrestRhythm ?? state.arrestRhythm,
    arrestReason: partial.arrestReason ?? state.arrestReason,
    arrestForSec: partial.arrestForSec ?? state.arrestForSec,
  };
}

export function createInitialState(caseDef: SimCase): SimState {
  const values: Record<string, number> = {};
  const flags: Record<string, boolean> = {};
  const text: Record<string, string> = {};
  for (const [k, val] of Object.entries(caseDef.initial)) {
    if (typeof val === "number") values[k] = val;
    else if (typeof val === "boolean") flags[k] = val;
    else text[k] = val;
  }
  let state: SimState = {
    values,
    flags,
    text,
    alarms: [],
    log: ["Circuit online. Assess the patient and console, then intervene."],
    helpLevel: 0,
    outcome: "playing",
    tick: 0,
    score: 100,
    actionsTaken: [],
    timeSec: 0,
    recircFrac: 0,
    history: [],
    instabilitySec: 0,
    arrested: false,
    arrestRhythm: "sinus",
    arrestReason: "",
    arrestForSec: 0,
  };
  state = merge(state, settlePhysiology(state, 0));
  return state;
}

function settleAll(caseDef: SimCase, state: SimState, dtSec: number): SimState {
  let next = merge(state, settlePhysiology(state, dtSec));
  next = merge(next, evaluateArrest(next, caseDef, dtSec));
  return next;
}

export function applyControl(
  state: SimState,
  caseDef: SimCase,
  key: string,
  value: number,
): SimState {
  if (state.outcome !== "playing") return state;
  const next = merge(state, { values: { ...state.values, [key]: value } });
  return settleAll(caseDef, next, 0.15);
}

export function applyAction(
  caseDef: SimCase,
  state: SimState,
  actionId: string,
): SimState {
  if (state.outcome !== "playing") return state;

  let next: SimState = {
    ...state,
    actionsTaken: [...state.actionsTaken, actionId],
  };

  if (caseDef.onAction) {
    next = merge(next, caseDef.onAction(next, actionId));
  }
  next = merge(next, defaultAction(next, actionId));

  if (caseDef.harmfulActions?.includes(actionId)) {
    next = {
      ...next,
      score: Math.max(0, next.score - 12),
      log: [...next.log, "That move may be counterproductive here."],
    };
  } else if (caseDef.preferredActions?.includes(actionId)) {
    next = { ...next, score: Math.min(100, next.score + 5) };
  }

  next = { ...next, values: clampVitals(next.values) };
  next = settleAll(caseDef, next, 0.25);
  return finishIfDone(caseDef, next);
}

function defaultAction(state: SimState, actionId: string): Partial<SimState> {
  const v = { ...state.values };
  const flags = { ...state.flags };
  const log = [...state.log];
  const bump = (k: string, d: number) => {
    v[k] = (v[k] ?? 0) + d;
  };

  switch (actionId) {
    case "rpm_up":
      bump("rpm", 200);
      log.push(`RPM → ${Math.round(v.rpm)}`);
      break;
    case "rpm_down":
      bump("rpm", -200);
      log.push(`RPM → ${Math.round(v.rpm)}`);
      break;
    case "fdo2_up":
      bump("fdo2", 0.1);
      log.push(`FdO₂ → ${v.fdo2.toFixed(2)}`);
      break;
    case "fdo2_down":
      bump("fdo2", -0.1);
      log.push(`FdO₂ → ${v.fdo2.toFixed(2)}`);
      break;
    case "sweep_up":
      bump("sweep", 1);
      log.push(`Sweep → ${v.sweep.toFixed(1)} L/min`);
      break;
    case "sweep_down":
      bump("sweep", -1);
      log.push(`Sweep → ${v.sweep.toFixed(1)} L/min`);
      break;
    case "fluid_bolus":
      bump("cvp", 3.2);
      flags.volumeOk = true;
      log.push("500 mL bolus. Venous return improved.");
      break;
    case "diurese":
      bump("cvp", -3);
      log.push("Diuresis / UF started.");
      break;
    case "transfuse":
      bump("hb", 1.3);
      log.push("PRBC transfused.");
      break;
    case "vasopressor_up":
      bump("pressors", 1);
      log.push("Vasopressor increased.");
      break;
    case "vasopressor_down":
      bump("pressors", -1);
      log.push("Vasopressor weaned.");
      break;
    case "inotrope_up":
      bump("ino", 1);
      bump("nativeCO", 0.35);
      log.push("Inotrope increased.");
      break;
    case "inotrope_down":
      bump("ino", -1);
      bump("nativeCO", -0.3);
      log.push("Inotrope reduced.");
      break;
    case "vent_recruit":
      flags.lungsImproved = true;
      if (flags.northSouth) {
        flags.northSouth = false;
        log.push("Recruitment improved native lung O₂ — mixing gradient narrowing.");
      } else {
        log.push("Ventilation / PEEP optimized.");
      }
      break;
    case "check_cannulas":
      flags.cannulasChecked = true;
      if (flags.avalon && (flags.jetOff || flags.malposition || flags.recirculation)) {
        flags.jetOff = false;
        flags.malposition = false;
        flags.recirculation = false;
        log.push("Avalon rotated/advanced under imaging. Return jet aimed at the TV.");
      } else if (flags.recirculation) {
        flags.recirculation = false;
        log.push("Return/drainage distance increased. Recirculation falling.");
      } else if (flags.malposition) {
        flags.malposition = false;
        log.push("Cannula position corrected.");
      } else {
        log.push("Cannulas inspected — geometry acceptable.");
      }
      break;
    case "add_drainage":
      flags.extraDrainage = true;
      log.push("Additional drainage cannula online.");
      break;
    case "exchange_oxygenator":
      flags.oxyFail = false;
      flags.thrombosis = false;
      v.deltaP = 12;
      log.push("Oxygenator exchanged. Gas transfer restored.");
      break;
    case "deair_circuit":
      if (flags.airAlarm || flags.decannulation) {
        flags.airAlarm = false;
        flags.airCleared = true;
        log.push("Circuit clamped and de-aired. Flow can resume.");
      } else {
        log.push("No significant air found.");
      }
      break;
    case "hand_crank":
      if (flags.pumpFail) {
        flags.pumpFail = false;
        flags.pumpRestored = true;
        v.rpm = Math.max(v.rpm, 2800);
        log.push("Backup drive engaged. Circulation restored.");
      } else {
        log.push("Primary console still spinning.");
      }
      break;
    case "lv_unload":
      if (flags.lvDistend) {
        flags.lvDistend = false;
        flags.lvUnloaded = true;
        log.push("LV unloaded (vent / Impella). Pulsatility returning.");
      } else {
        log.push("No clear LV distension on current data.");
      }
      break;
    case "distal_perfusion":
      if (flags.limbIschemia) {
        flags.limbIschemia = false;
        flags.limbPerfused = true;
        log.push("Distal perfusion catheter placed. Foot pink, Doppler present.");
      } else {
        log.push("Limb already perfused.");
      }
      break;
    case "echo":
      flags.echoDone = true;
      if (flags.avalon && (flags.jetOff || flags.recirculation)) {
        log.push("Echo: Avalon return jet not at the tricuspid — rotate or change depth.");
      } else if (flags.avalon) log.push("Echo: Avalon jet directed at the TV. Bicaval position acceptable.");
      else if (flags.lvDistend) log.push("Echo: LV dilated, smoke, AV rarely opens.");
      else if (flags.tamponade) log.push("Echo: effusion with chamber collapse.");
      else if (flags.rvFail) log.push("Echo: RV dilated, D-sign, underfilled LV.");
      else log.push("Echo reviewed — integrate with console.");
      break;
    case "abg_postmem":
      flags.postMemAbg = true;
      if (flags.oxyFail) log.push("Post-membrane PaO₂ low on FdO₂ 1.0 — membrane failure.");
      else log.push("Post-membrane gases adequate.");
      break;
    case "adjust_anticoag_up":
      bump("act", 40);
      if (flags.thrombosis) flags.thrombosisImproving = true;
      log.push("Anticoagulation increased.");
      break;
    case "adjust_anticoag_down":
      bump("act", -40);
      if (flags.bleeding) {
        flags.bleeding = false;
        log.push("AC held. Bleeding slowing.");
      } else log.push("Anticoagulation reduced.");
      break;
    case "treat_fever":
      flags.vo2Reduced = true;
      log.push("Fever treated / VO₂ reduced.");
      break;
    case "vav_config":
      flags.vavMode = true;
      flags.vaMode = true;
      flags.northSouth = false;
      v.gateVen = v.gateVen > 0 ? v.gateVen : 45;
      log.push("Converted to V-AV. Titrate the venous-return Hoffman clamp — RPM is total flow only.");
      break;
    case "vva_config":
      flags.vvaMode = true;
      flags.vaMode = true;
      v.gateVen = v.gateVen > 0 ? v.gateVen : 82;
      log.push(
        "Arterial return Y'd onto the VV circuit (V-VA). The artery is high-R — clamp the venous return to send flow south.",
      );
      break;
    case "gate_tighten":
      v.gateVen = Math.max(0, (v.gateVen ?? 70) - 16);
      log.push(`Venous-return gate tightened (more arterial). Clamp ${Math.round(v.gateVen)}% open.`);
      break;
    case "gate_ease":
      v.gateVen = Math.min(100, (v.gateVen ?? 70) + 16);
      log.push(`Venous-return gate eased (more VV). Clamp ${Math.round(v.gateVen)}% open.`);
      break;
    case "wean_trial":
      if (flags.weanReady) {
        flags.weanSuccess = true;
        log.push("Wean trial tolerated.");
      } else {
        bump("lactate", 1.1);
        bump("spo2", -10);
        log.push("Wean not tolerated — restore support.");
      }
      break;
    case "cpr":
      flags.cprOn = true;
      v.cprUntil = state.timeSec + 22;
      log.push("CPR started — 100/min, board under the patient.");
      break;
    case "epi":
      bump("pressors", 1);
      if (state.arrested) flags.epiSinceArrest = true;
      log.push("Epinephrine 1 mg IV.");
      break;
    case "defibrillate":
      if (state.arrestRhythm === "vf") {
        if (flags.lvDistend && !flags.lvUnloaded) {
          log.push("Shock delivered — VF persists while the LV is still loaded.");
        } else {
          log.push("Shock delivered — VF terminated. Continue CPR and restore flow.");
          return { values: v, flags, log, arrestRhythm: "pea" };
        }
      } else {
        log.push("No shockable rhythm.");
      }
      break;
    default:
      break;
  }

  return { values: v, flags, log };
}

const ROSC_WINDOW_SEC = 28;

function finishIfDone(caseDef: SimCase, state: SimState): SimState {
  if (state.arrested && state.arrestForSec >= ROSC_WINDOW_SEC) {
    return {
      ...state,
      outcome: "fail" as Outcome,
      score: Math.max(0, state.score - 20),
      log: [
        ...state.log,
        `No ROSC — ${state.arrestRhythm.toUpperCase()} from ${state.arrestReason}.`,
      ],
    };
  }

  const ev = evaluateGoals(state, caseDef.goals);
  if (ev.failed && !state.arrested) {
    return {
      ...state,
      outcome: "fail" as Outcome,
      log: [...state.log, `Case failed: ${ev.failReason}`],
    };
  }
  if (ev.success && !state.arrested) {
    return {
      ...state,
      outcome: "success" as Outcome,
      score: Math.min(100, state.score + 8),
      log: [...state.log, "Goals met. Patient stabilized."],
    };
  }
  return state;
}

export function requestHelp(state: SimState, caseDef: SimCase): SimState {
  if (state.outcome !== "playing") return state;
  const level = Math.min(3, state.helpLevel + 1);
  const clue = caseDef.help[level - 1] ?? "Reassess console and patient together.";
  return {
    ...state,
    helpLevel: level,
    score: Math.max(0, state.score - 8 * level),
    log: [...state.log, `Help L${level}: ${clue}`],
  };
}

export function advanceTick(caseDef: SimCase, state: SimState, dtSec = 1.2): SimState {
  if (state.outcome !== "playing") return state;
  let next: SimState = {
    ...state,
    tick: state.tick + 1,
    timeSec: state.timeSec + dtSec,
  };
  next = settleAll(caseDef, next, dtSec);
  if (next.timeSec > 100 && next.outcome === "playing" && !next.arrested) {
    next = {
      ...next,
      values: {
        ...next.values,
        lactate: Math.min(18, (next.values.lactate ?? 2) + 0.04),
      },
    };
  }
  return finishIfDone(caseDef, next);
}

export function goalProgress(state: SimState, caseDef: SimCase) {
  return caseDef.goals.checks.map((c) => {
    const actual = getKey(state, c.key);
    return {
      ...c,
      actual,
      met: checkOp(actual, c.op, c.value, c.value2),
    };
  });
}

export function completeGuided(caseDef: SimCase, state: SimState): SimState {
  let s = state;
  for (const a of caseDef.preferredActions ?? []) {
    if (s.outcome !== "playing") break;
    s = applyAction(caseDef, s, a);
  }
  if (s.outcome === "playing") {
    s = {
      ...s,
      outcome: "success",
      score: Math.min(100, s.score + 6),
      log: [...s.log, "Guided path complete — review the debrief."],
    };
  }
  return s;
}

function settleSandbox(state: SimState, steps = 4): SimState {
  let next = state;
  for (let i = 0; i < steps; i++) {
    next = merge(next, settlePhysiology(next, 0.9));
  }
  return next;
}

export function applySandboxControl(state: SimState, key: string, value: number): SimState {
  const next = merge(state, { values: clampVitals({ ...state.values, [key]: value }) });
  return settleSandbox(next);
}

export function applySandboxMode(state: SimState, mode: "VV" | "VA"): SimState {
  const va = mode === "VA";
  const next = merge(state, {
    flags: { ...state.flags, vaMode: va },
    values: {
      ...state.values,
      nativeCO: va ? 2.8 : 5,
      svr: va ? 1100 : 900,
      pp: va ? 16 : 40,
      pressors: 1,
    },
  });
  return settleSandbox(next);
}

export function advanceSandbox(state: SimState, dtSec = 1.2): SimState {
  const next: SimState = {
    ...state,
    tick: state.tick + 1,
    timeSec: state.timeSec + dtSec,
  };
  return merge(next, settlePhysiology(next, dtSec));
}

export function projectPhysiology(state: SimState, steps = 10, dtSec = 1): SimState {
  let s = state;
  for (let i = 0; i < steps; i++) {
    s = merge(s, settlePhysiology(s, dtSec));
  }
  return s;
}
