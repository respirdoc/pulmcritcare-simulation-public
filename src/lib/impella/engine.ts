import { clampVitals, evaluateShock, settlePhysiology } from "./physiology";
import type { CaseGoals, ImpellaCase, ImpellaMode, ImpellaState, Outcome } from "./types";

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

function getKey(state: ImpellaState, key: string): number | boolean | undefined {
  if (key in state.flags) return state.flags[key];
  if (key in state.values) return state.values[key];
  return undefined;
}

export function evaluateGoals(state: ImpellaState, goals: CaseGoals) {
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

function merge(state: ImpellaState, partial: Partial<ImpellaState> | null): ImpellaState {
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
    history: partial.history ?? state.history,
    instabilitySec: partial.instabilitySec ?? state.instabilitySec,
    arrested: partial.arrested ?? state.arrested,
    arrestReason: partial.arrestReason ?? state.arrestReason,
  };
}

export function createInitialState(caseDef: ImpellaCase): ImpellaState {
  const values: Record<string, number> = {};
  const flags: Record<string, boolean> = {};
  const text: Record<string, string> = { mode: caseDef.mode };
  for (const [k, val] of Object.entries(caseDef.initial)) {
    if (typeof val === "number") values[k] = val;
    else if (typeof val === "boolean") flags[k] = val;
    else text[k] = val;
  }
  let state: ImpellaState = {
    values,
    flags,
    text,
    alarms: [],
    log: ["Console online. Confirm position, then titrate P-level."],
    helpLevel: 0,
    outcome: "playing",
    tick: 0,
    score: 100,
    actionsTaken: [],
    timeSec: 0,
    history: [],
    instabilitySec: 0,
    arrested: false,
    arrestReason: "",
  };
  state = merge(state, settlePhysiology(state, caseDef, 0));
  return state;
}

function settleAll(caseDef: ImpellaCase, state: ImpellaState, dtSec: number): ImpellaState {
  let next = merge(state, settlePhysiology(state, caseDef, dtSec));
  next = merge(next, evaluateShock(next, caseDef, dtSec));
  return next;
}

export function applyControl(
  state: ImpellaState,
  caseDef: ImpellaCase,
  key: string,
  value: number,
): ImpellaState {
  if (state.outcome !== "playing") return state;
  const next = merge(state, { values: { ...state.values, [key]: value } });
  return settleAll(caseDef, next, 0.15);
}

export function applyAction(
  caseDef: ImpellaCase,
  state: ImpellaState,
  actionId: string,
): ImpellaState {
  if (state.outcome !== "playing") return state;

  let next: ImpellaState = {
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

function defaultAction(state: ImpellaState, actionId: string): Partial<ImpellaState> {
  const v = { ...state.values };
  const flags = { ...state.flags };
  const log = [...state.log];
  const bump = (k: string, d: number) => {
    v[k] = (v[k] ?? 0) + d;
  };

  switch (actionId) {
    case "p_up":
      v.pLevel = Math.min(9, Math.round(v.pLevel ?? 2) + 1);
      if (state.alarms.includes("SUCTION") || flags.emptyLV) {
        log.push(`P-level → ${v.pLevel}. Climbing P into a dry ventricle deepens suction.`);
      } else {
        log.push(`P-level → ${v.pLevel}`);
      }
      break;
    case "p_down":
      v.pLevel = Math.max(0, Math.round(v.pLevel ?? 2) - 1);
      log.push(
        v.pLevel <= 0
          ? "P-level → 0. Pump is off — do not linger here (thrombosis)."
          : `P-level → ${v.pLevel}`,
      );
      break;
    case "fluid_bolus":
      bump("cvp", 3.2);
      bump("pcwp", 2.4);
      flags.volumeOk = true;
      flags.emptyLV = false;
      log.push("500 mL bolus. Inlet filling improved.");
      break;
    case "volume_challenge":
      bump("cvp", 2);
      bump("pcwp", 1.5);
      if ((v.cvp ?? 0) >= 8) flags.volumeOk = true;
      flags.emptyLV = false;
      log.push("Volume challenge. Watch whether flow rises or CVP just climbs.");
      break;
    case "diurese":
      bump("cvp", -3);
      bump("pcwp", -2.4);
      flags.volumeOk = false;
      log.push("Diuresis started.");
      break;
    case "transfuse":
      bump("hb", 1.3);
      log.push("PRBC transfused.");
      break;
    case "vasopressor_up":
      bump("pressors", 1);
      bump("svr", 180);
      log.push("Vasopressor increased. Afterload up — axial flow may fall.");
      break;
    case "vasopressor_down":
      bump("pressors", -1);
      bump("svr", -160);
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
    case "reduce_afterload":
      bump("svr", -520);
      flags.afterloadHigh = false;
      flags.afterloadReduced = true;
      log.push("Afterload reduced. Impella should deliver more flow at the same P-level.");
      break;
    case "reposition":
      if ((flags.malposition || flags.inAorta) && !flags.echoDone) {
        flags.malposition = true;
        flags.inAorta = true;
        flags.positionOk = false;
        log.push("Blind pull-back: both signals now look aortic and motor current flattened — Position in Aorta.");
      } else {
        flags.malposition = false;
        flags.inAorta = false;
        flags.positionOk = true;
        log.push("Device repositioned under imaging. Inlet mid-cavity, outlet above the AV.");
      }
      break;
    case "fix_purge":
      flags.purgeFail = false;
      flags.purgeFixed = true;
      flags.motorFail = false;
      v.purgePressure = 420;
      v.purgeFlow = 14;
      log.push("Purge cassette / line exchanged. Pressure back in range.");
      break;
    case "echo":
      flags.echoDone = true;
      if (flags.malposition) log.push("Echo: inlet not mid-cavity — too close to the AV or against the wall.");
      else if (flags.rvFail && !flags.rvSupported) log.push("Echo: RV dilated, D-sign, underfilled LV. PAPi will be low.");
      else if (flags.lvLoaded) log.push("Echo: LV still loaded, smoke, AV barely opening — unload harder.");
      else if (flags.emptyLV || state.alarms.includes("SUCTION")) log.push("Echo: LV underfilled / kissing walls. Give volume or ease P.");
      else if (flags.arrhythmia) log.push("Echo: no effective filling during the run of VT.");
      else log.push("Echo: inlet mid-cavity, outlet above the AV. Integrate with the console.");
      break;
    case "hold_heparin":
      flags.heparinHeld = true;
      if (flags.bleeding) {
        flags.bleeding = false;
        log.push("Purge heparin held. Access bleeding slowing.");
      } else {
        log.push("Purge heparin held. Cassette running dextrose only.");
      }
      break;
    case "switch_bival":
      flags.bivalOn = true;
      flags.heparinHeld = true;
      flags.hit = false;
      log.push("Anticoagulation switched to bivalirudin. Purge heparin off.");
      break;
    case "rv_support":
      flags.rvFail = false;
      flags.rvSupported = true;
      flags.emptyLV = false;
      bump("cvp", -6);
      v.paPulse = Math.max(v.paPulse ?? 10, 20);
      log.push("RV support on (ino / iNO / RP). LV is filling again.");
      break;
    case "escalate_mcs":
      flags.escalated = true;
      bump("nativeCO", 0.8);
      bump("map", 10);
      log.push("Escalated MCS (5.5 / VA-ECMO / durable). CP was at the ceiling.");
      break;
    case "distal_perfusion":
      if (flags.limbIschemia) {
        flags.limbIschemia = false;
        flags.limbPerfused = true;
        log.push("Antegrade perfusion sheath placed. Foot pink, Doppler present.");
      } else {
        log.push("Limb already perfused.");
      }
      break;
    case "antiarrhythmic":
      flags.arrhythmia = false;
      flags.vtStorm = false;
      flags.emptyLV = false;
      v.hr = 92;
      log.push("Rhythm controlled. LV is filling between beats again.");
      break;
    case "wean_trial":
      if (flags.weanReady) {
        flags.weanSuccess = true;
        log.push("Wean trial tolerated — MAP and lactate held.");
      } else {
        bump("lactate", 1.1);
        bump("map", -10);
        log.push("Wean not tolerated — restore P-level.");
      }
      break;
    default:
      break;
  }

  return { values: v, flags, log };
}

function finishIfDone(caseDef: ImpellaCase, state: ImpellaState): ImpellaState {
  if (state.arrested) {
    return {
      ...state,
      outcome: "fail" as Outcome,
      score: Math.max(0, state.score - 16),
      log: [
        ...state.log,
        `Case failed — ${state.arrestReason || "uncorrected shock"}.`,
      ],
    };
  }

  const ev = evaluateGoals(state, caseDef.goals);
  if (ev.failed) {
    return {
      ...state,
      outcome: "fail" as Outcome,
      log: [...state.log, `Case failed: ${ev.failReason}`],
    };
  }
  if (ev.success) {
    return {
      ...state,
      outcome: "success" as Outcome,
      score: Math.min(100, state.score + 8),
      log: [...state.log, "Goals met. Patient stabilized."],
    };
  }
  return state;
}

export function requestHelp(state: ImpellaState, caseDef: ImpellaCase): ImpellaState {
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

export function advanceTick(caseDef: ImpellaCase, state: ImpellaState, dtSec = 1.2): ImpellaState {
  if (state.outcome !== "playing") return state;
  let next: ImpellaState = {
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

export function goalProgress(state: ImpellaState, caseDef: ImpellaCase) {
  return caseDef.goals.checks.map((c) => {
    const actual = getKey(state, c.key);
    return {
      ...c,
      actual,
      met: checkOp(actual, c.op, c.value, c.value2),
    };
  });
}

export function completeGuided(caseDef: ImpellaCase, state: ImpellaState): ImpellaState {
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

function settleSandbox(state: ImpellaState, caseDef: ImpellaCase, steps = 4): ImpellaState {
  let next = state;
  for (let i = 0; i < steps; i++) {
    next = merge(next, settlePhysiology(next, caseDef, 0.9));
  }
  return next;
}

export function applySandboxControl(
  state: ImpellaState,
  caseDef: ImpellaCase,
  key: string,
  value: number,
): ImpellaState {
  const next = merge(state, { values: clampVitals({ ...state.values, [key]: value }) });
  return settleSandbox(next, caseDef);
}

export function applySandboxMode(
  state: ImpellaState,
  caseDef: ImpellaCase,
  mode: ImpellaMode,
): ImpellaState {
  const next = merge(state, { text: { ...state.text, mode } });
  return settleSandbox(next, caseDef);
}

export function advanceSandbox(caseDef: ImpellaCase, state: ImpellaState, dtSec = 1.2): ImpellaState {
  const next: ImpellaState = {
    ...state,
    tick: state.tick + 1,
    timeSec: state.timeSec + dtSec,
  };
  return merge(next, settlePhysiology(next, caseDef, dtSec));
}

export function projectPhysiology(
  caseDef: ImpellaCase,
  state: ImpellaState,
  steps = 10,
  dtSec = 1,
): ImpellaState {
  let s = state;
  for (let i = 0; i < steps; i++) {
    s = merge(s, settlePhysiology(s, caseDef, dtSec));
  }
  return s;
}
