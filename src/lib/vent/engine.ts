import { clampVitals, evaluateCrisis, settlePhysiology } from "./physiology";
import type { CaseGoals, Outcome, VentCase, VentMode, VentState } from "./types";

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

function getKey(state: VentState, key: string): number | boolean | undefined {
  if (key in state.values) return state.values[key];
  if (key in state.flags) return state.flags[key];
  return undefined;
}

export function evaluateGoals(state: VentState, goals: CaseGoals) {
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

function merge(state: VentState, partial: Partial<VentState> | null): VentState {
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

export function createInitialState(caseDef: VentCase): VentState {
  const values: Record<string, number> = {};
  const flags: Record<string, boolean> = {};
  const text: Record<string, string> = { mode: caseDef.mode };
  for (const [k, val] of Object.entries(caseDef.initial)) {
    if (typeof val === "number") values[k] = val;
    else if (typeof val === "boolean") flags[k] = val;
    else text[k] = val;
  }
  let state: VentState = {
    values,
    flags,
    text,
    alarms: [],
    log: ["Ventilator online. Read the scalars before you turn a knob."],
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

function settleAll(caseDef: VentCase, state: VentState, dtSec: number): VentState {
  let next = merge(state, settlePhysiology(state, caseDef, dtSec));
  next = merge(next, evaluateCrisis(next, caseDef, dtSec));
  return next;
}

export function applyControl(
  state: VentState,
  caseDef: VentCase,
  key: string,
  value: number,
): VentState {
  if (state.outcome !== "playing") return state;
  const next = merge(state, { values: { ...state.values, [key]: value } });
  const settled = settleAll(caseDef, next, 0.15);
  const labels: Record<string, string> = {
    vt: `VT → ${Math.round(value)} mL`,
    rr: `RR → ${Math.round(value)}`,
    fio2: `FiO₂ → ${value.toFixed(2)}`,
    peep: `PEEP → ${Math.round(value)}`,
    flowLpm: `Flow → ${Math.round(value)} L/min`,
    ti: `Ti → ${value.toFixed(2)} s`,
    pc: `PC → ${Math.round(value)} cm H₂O`,
    ps: `PS → ${Math.round(value)} cm H₂O`,
    trigger: `Trigger → ${value.toFixed(1)}`,
  };
  const line = labels[key];
  if (line && settled.log[settled.log.length - 1] !== line) {
    return { ...settled, log: [...settled.log, line] };
  }
  return settled;
}

export function applyAction(
  caseDef: VentCase,
  state: VentState,
  actionId: string,
): VentState {
  if (state.outcome !== "playing") return state;

  let next: VentState = {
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

function defaultAction(state: VentState, actionId: string): Partial<VentState> {
  const v = { ...state.values };
  const flags = { ...state.flags };
  const text = { ...state.text };
  const log = [...state.log];
  const bump = (k: string, d: number) => {
    v[k] = (v[k] ?? 0) + d;
  };

  switch (actionId) {
    case "vt_up":
      bump("vt", 50);
      log.push(`VT → ${Math.round(v.vt)} mL`);
      break;
    case "vt_down":
      bump("vt", -50);
      log.push(`VT → ${Math.round(v.vt)} mL`);
      break;
    case "rr_up":
      bump("rr", 2);
      log.push(`RR → ${Math.round(v.rr)}`);
      break;
    case "rr_down":
      bump("rr", -2);
      log.push(`RR → ${Math.round(v.rr)}`);
      break;
    case "fio2_up":
      bump("fio2", 0.1);
      log.push(`FiO₂ → ${v.fio2.toFixed(2)}`);
      break;
    case "fio2_down":
      bump("fio2", -0.1);
      log.push(`FiO₂ → ${v.fio2.toFixed(2)}`);
      break;
    case "peep_up":
      bump("peep", 2);
      log.push(`PEEP → ${Math.round(v.peep)}`);
      break;
    case "peep_down":
      bump("peep", -2);
      log.push(`PEEP → ${Math.round(v.peep)}`);
      break;
    case "flow_up":
      bump("flowLpm", 10);
      if (v.flowLpm >= 70) flags.flowStarve = false;
      log.push(`Inspiratory flow → ${Math.round(v.flowLpm)} L/min`);
      break;
    case "flow_down":
      bump("flowLpm", -10);
      log.push(`Inspiratory flow → ${Math.round(v.flowLpm)} L/min`);
      break;
    case "ti_up":
      bump("ti", 0.15);
      log.push(`Ti → ${v.ti.toFixed(2)} s`);
      break;
    case "ti_down":
      bump("ti", -0.15);
      log.push(`Ti → ${v.ti.toFixed(2)} s`);
      break;
    case "pc_up":
      bump("pc", 2);
      log.push(`PC → ${Math.round(v.pc)}`);
      break;
    case "pc_down":
      bump("pc", -2);
      log.push(`PC → ${Math.round(v.pc)}`);
      break;
    case "ps_up":
      bump("ps", 2);
      log.push(`PS → ${Math.round(v.ps)}`);
      break;
    case "ps_down":
      bump("ps", -2);
      log.push(`PS → ${Math.round(v.ps)}`);
      break;
    case "trigger_sens":
      bump("trigger", -0.5);
      log.push(`Flow trigger → ${v.trigger.toFixed(1)} L/min (more sensitive)`);
      break;
    case "trigger_desens":
      bump("trigger", 0.8);
      flags.autoTrigger = false;
      log.push(`Flow trigger → ${v.trigger.toFixed(1)} L/min (less sensitive)`);
      break;
    case "mode_vc":
      text.mode = "VC";
      log.push("Mode → VC");
      break;
    case "mode_pc":
      text.mode = "PC";
      flags.flowStarve = false;
      log.push("Mode → PC");
      break;
    case "mode_psv":
      text.mode = "PSV";
      log.push("Mode → PS/CPAP");
      break;
    case "insp_hold":
      flags.inspHold = true;
      log.push(
        `Inspiratory hold. Pplat ${Math.round(v.pplat ?? 0)} · driving pressure ${Math.round(v.drivingP ?? 0)} cm H₂O.`,
      );
      break;
    case "exp_hold":
      flags.expHold = true;
      log.push(
        `Expiratory hold. Total PEEP ${(v.peep + (v.autoPeep ?? 0)).toFixed(0)} · auto-PEEP ${Math.round(v.autoPeep ?? 0)} cm H₂O.`,
      );
      break;
    case "suction":
      flags.suctioned = true;
      flags.secretions = false;
      bump("raw", -8);
      log.push("ETT suctioned. Peak pressure should fall if this was mucus.");
      break;
    case "bronchodilator":
      flags.bronchodilated = true;
      flags.bronchospasm = false;
      bump("raw", -10);
      log.push("Nebulized bronchodilator given. Watch expiratory flow and auto-PEEP.");
      break;
    case "sedation_up":
      bump("sedation", 1);
      flags.sedated = true;
      log.push("Sedation increased. Drive down — asynchrony may quiet.");
      break;
    case "sedation_down":
      bump("sedation", -1);
      log.push("Sedation lightened.");
      break;
    case "paralyze":
      flags.paralyzed = true;
      flags.doubleTrigger = false;
      flags.reverseTrigger = false;
      flags.flowStarve = false;
      flags.missedTrigger = false;
      if (flags.mh && !flags.dantrolene) {
        log.push("NMB will not break MH rigidity — that is sarcoplasmic reticulum, not NMJ. Give dantrolene.");
      } else {
        log.push("NMB given. Patient effort gone. Confirm train-of-four and lung protection.");
      }
      break;
    case "fluid_bolus":
      bump("cvp", 3);
      bump("iap", 1.5);
      flags.volumeOk = true;
      log.push("500 mL bolus.");
      break;
    case "diurese":
      bump("cvp", -3);
      log.push("Diuresis started.");
      break;
    case "vasopressor_up":
      bump("pressors", 1);
      log.push("Vasopressor increased.");
      break;
    case "vasopressor_down":
      bump("pressors", -1);
      log.push("Vasopressor weaned.");
      break;
    case "ng_decompress":
      flags.ngDecompressed = true;
      bump("iap", -4);
      log.push("OG/NG tube to suction. Gastric decompression.");
      break;
    case "bladder_pressure":
      flags.iapMeasured = true;
      log.push(
        `Bladder pressure (IAP) ${Math.round(v.iap ?? 8)} mmHg. ACS if IAP > 20 with new organ failure.`,
      );
      break;
    case "paracentesis":
      if (flags.ascites) {
        flags.acs = false;
        flags.decompressed = true;
        bump("iap", -12);
        log.push("Large-volume paracentesis. Abdomen softer, IAP falling.");
      } else {
        log.push("No drainable ascites on ultrasound.");
      }
      break;
    case "laparotomy":
      flags.decompressed = true;
      flags.acs = false;
      v.iap = 10;
      log.push("Decompressive laparotomy. Chest wall compliance should recover.");
      break;
    case "needle_decompress":
    case "chest_tube":
      flags.chestTube = true;
      flags.pneumo = false;
      flags.tensionPtx = false;
      if (flags.bpf) {
        log.push("Chest tube in. Massive leak persists — that is the fistula, not a missed PTX.");
      } else {
        log.push("Pleural drainage. Airway pressures and MAP should recover if this was tension.");
      }
      break;
    case "prone":
      flags.prone = true;
      log.push("Prone positioning. Give it time — PaO₂ rises over hours, not seconds.");
      break;
    case "recruit":
      flags.recruited = true;
      bump("peep", 2);
      log.push("Recruitment / higher PEEP strategy. Watch the RV and driving pressure.");
      break;
    case "drain_circuit":
      flags.circuitDrained = true;
      flags.autoTrigger = false;
      flags.cardiogenic = false;
      log.push("Water emptied from the circuit. Auto-triggering from condensate should stop.");
      break;
    case "check_circuit":
      flags.circuitChecked = true;
      if (flags.circuitLeak && !flags.circuitFixed) {
        log.push("Circuit leak at an expiratory-limb connection. Reseat it.");
      } else if (flags.leak) {
        log.push("Circuit is tight. The leak is distal — cuff or fistula.");
      } else {
        log.push("Circuit intact. No disconnect, no pool of water.");
      }
      break;
    case "fix_circuit":
      flags.circuitFixed = true;
      flags.circuitLeak = false;
      log.push("Circuit reseated. Leak gone.");
      break;
    case "check_cuff":
      flags.cuffChecked = true;
      if (flags.leak && !flags.bpf) {
        log.push("Pilot balloon soft. Cuff leak. Inflate to 20–30 cm H₂O or change the tube.");
      } else {
        log.push("Cuff pressure is in range.");
      }
      break;
    case "fix_cuff":
      flags.cuffFixed = true;
      flags.leak = false;
      log.push("Cuff inflated / ETT exchanged. Expired VT should match inspired.");
      break;
    case "change_ett":
      flags.ettFixed = true;
      flags.kinkedEtt = false;
      flags.cuffFixed = true;
      flags.leak = false;
      log.push("ETT replaced. Tube patent, cuff holds.");
      break;
    case "echo":
      flags.echoDone = true;
      if (flags.rvFail) log.push("Echo: dilated RV, D-sign, underfilled LV. High PEEP is afterload.");
      else if (flags.pneumo && !flags.chestTube) log.push("Echo / lung US: absent sliding, barcode sign, RV strain.");
      else if (flags.acs) log.push("Echo: small underfilled ventricles, high airway pressure, tense abdomen.");
      else log.push("Echo: biventricular function reasonable. Integrate with the scalars.");
      break;
    case "cxr":
      flags.cxrDone = true;
      if (flags.pneumo && !flags.chestTube) log.push("CXR: large pneumothorax, mediastinum shifted.");
      else if (flags.ards) log.push("CXR: bilateral opacities, not a simple lobar collapse.");
      else if (flags.kinkedEtt) log.push("CXR: ETT kinked / malpositioned.");
      else log.push("CXR reviewed. Correlate with PIP/Pplat, not the other way around.");
      break;
    case "abg":
      flags.abgDone = true;
      log.push(
        `ABG: pH ${v.ph?.toFixed(2)} · PaCO₂ ${Math.round(v.paco2 ?? 40)} · PaO₂ ${Math.round(v.pao2 ?? 80)} · HCO₃ ${Math.round(v.hco3 ?? 24)}.`,
      );
      break;
    case "disconnect":
      flags.disconnected = true;
      v.autoPeep = 0;
      log.push("Circuit disconnected. If MAP recovers, that was auto-PEEP obstructive shock.");
      break;
    case "reconnect":
      flags.disconnected = false;
      log.push("Reconnected. Lengthen Te before you put them back on the same rate.");
      break;
    case "anticoagulate":
      flags.anticoagulated = true;
      log.push("Anticoagulation started.");
      break;
    case "rv_support":
      flags.rvSupported = true;
      log.push("RV support (ino / iNO / lower PEEP). Do not climb PEEP into a failing RV.");
      break;
    case "dantrolene":
      flags.dantrolene = true;
      flags.mhTreated = true;
      bump("rr", 4);
      v.fio2 = Math.max(v.fio2 ?? 0.5, 1);
      log.push("Dantrolene 2.5 mg/kg IV. High-flow 100% O₂. Repeat until ETCO₂, rigidity, and temperature break.");
      break;
    case "active_cooling":
      flags.cooled = true;
      bump("temp", -1.2);
      log.push("Active cooling: ice packs, cold IVF, surface cooling. Stop when core is ~38 °C.");
      break;
    case "treat_hyperK":
      flags.kTreated = true;
      v.k = Math.min(v.k ?? 6, 4.6);
      log.push("Hyperkalemia treated (calcium + insulin/glucose). Do not give a calcium-channel blocker.");
      break;
    case "change_circuit":
      flags.circuitChanged = true;
      flags.volatileOff = true;
      v.fio2 = 1;
      log.push("Volatiles off. Fresh circuit / charcoal filter, high-flow 100% O₂. The vaporizer is the trigger.");
      break;
    default:
      break;
  }

  return { values: v, flags, text, log };
}

function finishIfDone(caseDef: VentCase, state: VentState): VentState {
  if (state.arrested) {
    return {
      ...state,
      outcome: "fail" as Outcome,
      score: Math.max(0, state.score - 16),
      log: [...state.log, `Case failed — ${state.arrestReason || "uncorrected collapse"}.`],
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
      log: [...state.log, "Goals met. Patient and ventilator aligned."],
    };
  }
  return state;
}

export function requestHelp(state: VentState, caseDef: VentCase): VentState {
  if (state.outcome !== "playing") return state;
  const level = Math.min(3, state.helpLevel + 1);
  const clue = caseDef.help[level - 1] ?? "Reassess scalars and the patient together.";
  return {
    ...state,
    helpLevel: level,
    score: Math.max(0, state.score - 8 * level),
    log: [...state.log, `Help L${level}: ${clue}`],
  };
}

export function advanceTick(caseDef: VentCase, state: VentState, dtSec = 1.2): VentState {
  if (state.outcome !== "playing") return state;
  let next: VentState = {
    ...state,
    tick: state.tick + 1,
    timeSec: state.timeSec + dtSec,
  };
  next = settleAll(caseDef, next, dtSec);
  return finishIfDone(caseDef, next);
}

export function goalProgress(state: VentState, caseDef: VentCase) {
  return caseDef.goals.checks.map((c) => {
    const actual = getKey(state, c.key);
    return {
      ...c,
      actual,
      met: checkOp(actual, c.op, c.value, c.value2),
    };
  });
}

export function completeGuided(caseDef: VentCase, state: VentState): VentState {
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

/** Lab-only: settle mechanics without crisis, goals, or a fail. */
function settleSandbox(state: VentState, caseDef: VentCase, steps = 4): VentState {
  let next = state;
  for (let i = 0; i < steps; i++) {
    next = merge(next, settlePhysiology(next, caseDef, 0.9));
  }
  return next;
}

export function applySandboxControl(
  state: VentState,
  caseDef: VentCase,
  key: string,
  value: number,
): VentState {
  const next = merge(state, { values: clampVitals({ ...state.values, [key]: value }) });
  return settleSandbox(next, caseDef);
}

export function applySandboxMode(
  state: VentState,
  caseDef: VentCase,
  mode: VentMode,
): VentState {
  const next = merge(state, { text: { ...state.text, mode } });
  return settleSandbox(next, caseDef);
}

export function advanceSandbox(caseDef: VentCase, state: VentState, dtSec = 1.2): VentState {
  const next: VentState = {
    ...state,
    tick: state.tick + 1,
    timeSec: state.timeSec + dtSec,
  };
  return merge(next, settlePhysiology(next, caseDef, dtSec));
}

export function projectPhysiology(caseDef: VentCase, state: VentState, steps = 10, dtSec = 1): VentState {
  let s = state;
  for (let i = 0; i < steps; i++) {
    s = merge(s, settlePhysiology(s, caseDef, dtSec));
  }
  return s;
}
