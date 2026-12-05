import { clampVitals, settlePhysiology } from "./physiology";
import type { CaseGoals, Outcome, RhcCase, RhcState } from "./types";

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

function getKey(state: RhcState, key: string): number | boolean | undefined {
  if (key in state.flags) return state.flags[key];
  if (key in state.values) return state.values[key];
  return undefined;
}

export function evaluateGoals(state: RhcState, goals: CaseGoals) {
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

function merge(state: RhcState, partial: Partial<RhcState> | null): RhcState {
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
  };
}

export function createInitialState(caseDef: RhcCase): RhcState {
  const values: Record<string, number> = {};
  const flags: Record<string, boolean> = {};
  const text: Record<string, string> = {};
  for (const [k, val] of Object.entries(caseDef.initial)) {
    if (typeof val === "number") values[k] = val;
    else if (typeof val === "boolean") flags[k] = val;
    else text[k] = val;
  }
  let state: RhcState = {
    values,
    flags,
    text,
    alarms: [],
    log: ["Catheter in the PA. Assess the tracing, then intervene."],
    helpLevel: 0,
    outcome: "playing",
    tick: 0,
    score: 100,
    actionsTaken: [],
    timeSec: 0,
    history: [],
  };
  state = merge(state, settlePhysiology(state, 0));
  return state;
}

function settleAll(_caseDef: RhcCase, state: RhcState, dtSec: number): RhcState {
  return merge(state, settlePhysiology(state, dtSec));
}

export function applyControl(
  state: RhcState,
  caseDef: RhcCase,
  key: string,
  value: number,
): RhcState {
  if (state.outcome !== "playing") return state;
  const next = merge(state, { values: { ...state.values, [key]: value } });
  return settleAll(caseDef, next, 0.15);
}

export function applyAction(
  caseDef: RhcCase,
  state: RhcState,
  actionId: string,
): RhcState {
  if (state.outcome !== "playing") return state;

  let next: RhcState = {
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

function defaultAction(state: RhcState, actionId: string): Partial<RhcState> {
  const v = { ...state.values };
  const flags = { ...state.flags };
  const log = [...state.log];
  const bump = (k: string, d: number) => {
    v[k] = (v[k] ?? 0) + d;
  };

  switch (actionId) {
    case "fluid_bolus": {
      bump("ra", 2.4);
      bump("pcwp", 3.0);
      if (flags.hypovolemia || flags.rvInfarct) {
        bump("co", 0.55);
        bump("map", 8);
        bump("urine", 8);
      } else if (flags.wet || flags.cardiogenic || flags.hfpef || flags.postcapPh) {
        bump("co", -0.15);
        bump("map", 2);
        bump("pcwp", 3);
      } else if (flags.tamponade) {
        bump("ra", 1.2);
        bump("co", 0.1);
        bump("map", 2);
      } else if (flags.massivePe) {
        bump("ra", 2.5);
        bump("co", -0.2);
        bump("map", -2);
      } else if (flags.airEmbolus && !flags.airCleared) {
        bump("ra", 2);
        bump("co", 0.2);
        bump("map", 3);
        log.push("500 mL bolus. Filling pressures up. A little volume can raise venous pressure and stop more air.");
        flags.volumeOk = true;
        break;
      } else if (flags.highOutput) {
        bump("pcwp", 2);
        bump("co", 0.1);
      } else {
        bump("co", 0.28);
        bump("map", 5);
      }
      flags.volumeOk = true;
      log.push("500 mL bolus. Filling pressures up.");
      break;
    }
    case "diurese": {
      bump("ra", -2.4);
      bump("pcwp", -3.4);
      if (flags.wet || flags.cardiogenic || flags.postcapPh || flags.hfpef || flags.cpcPh) {
        bump("co", 0.32);
        bump("map", 2);
        if ((v.pcwp ?? 20) < 18) flags.wet = false;
      } else if (flags.hypovolemia || flags.rvInfarct) {
        bump("co", -0.4);
        bump("map", -8);
      } else {
        bump("co", -0.2);
        bump("map", -5);
      }
      log.push("Diuresis started. Wedge drifting down.");
      break;
    }
    case "stop_fluids":
      flags.fluidsStopped = true;
      log.push("Maintenance fluids stopped. Stop filling a high-output ventricle.");
      break;
    case "fluid_challenge": {
      flags.fluidChallengeDone = true;
      bump("ra", 2.8);
      if (flags.occultHfpef || flags.hfpef) {
        bump("pcwp", 9);
        bump("paMean", 8);
        bump("co", 0.12);
        flags.occultRevealed = true;
        log.push("500 mL challenge: PCWP jumped >18 with little CO gain — occult HFpEF.");
      } else {
        bump("pcwp", 3);
        bump("co", 0.45);
        log.push("500 mL challenge: CO rose, wedge stayed reasonable. Preload-responsive.");
      }
      break;
    }
    case "transfuse":
      bump("hb", 1.3);
      bump("svo2", 3);
      if (flags.bleeding || flags.hypovolemia) {
        bump("map", 5);
        bump("co", 0.2);
        flags.bleeding = false;
      }
      log.push("PRBC transfused. DO₂ up.");
      break;
    case "vasopressor_up":
      bump("pressors", 1);
      bump("map", flags.sepsis ? 10 : 8);
      if (flags.cardiogenic) bump("co", -0.12);
      log.push("Vasopressor increased.");
      break;
    case "vasopressor_down":
      bump("pressors", -1);
      bump("map", -8);
      log.push("Vasopressor weaned.");
      break;
    case "inotrope_up":
      bump("ino", 1);
      bump("co", 0.48);
      bump("pcwp", -2);
      bump("hr", 8);
      bump("map", 4);
      if (flags.rvInfarct || flags.massivePe || flags.rvStrain || flags.airEmbolus) {
        bump("ra", -2);
        bump("co", 0.15);
      }
      log.push("Inotrope increased.");
      break;
    case "inotrope_down":
      bump("ino", -1);
      bump("co", -0.4);
      bump("hr", -6);
      bump("map", -3);
      log.push("Inotrope reduced.");
      break;
    case "vasodilator":
      bump("map", -10);
      bump("pcwp", -4);
      if ((flags.cardiogenic || flags.largeV) && (v.map ?? 70) > 62) bump("co", 0.4);
      if (flags.tamponade || flags.massivePe || flags.airEmbolus || (v.map ?? 70) < 60) bump("map", -6);
      log.push("Systemic vasodilator on — afterload down.");
      break;
    case "pulm_vasodilator":
      bump("paSys", -8);
      bump("paDias", -4);
      bump("paMean", -6);
      flags.pulmVdOn = true;
      if (flags.precapPh || flags.rvStrain || flags.massivePe) {
        bump("co", 0.4);
        bump("ra", -2);
        log.push("Inhaled pulmonary vasodilator. PVR falling, RV stroke rising.");
      } else if (flags.postcapPh || flags.hfpef || flags.wet) {
        bump("pcwp", 4);
        log.push("Pulmonary vasodilator with a high wedge — risk of flooding the lung.");
      } else {
        log.push("Pulmonary vasodilator started.");
      }
      break;
    case "rezero":
      if (flags.notZeroed) {
        if (typeof v.trueRa === "number") v.ra = v.trueRa;
        if (typeof v.truePcwp === "number") v.pcwp = v.truePcwp;
        if (typeof v.truePaSys === "number") v.paSys = v.truePaSys;
        if (typeof v.truePaDias === "number") v.paDias = v.truePaDias;
        if (typeof v.truePaMean === "number") v.paMean = v.truePaMean;
        if (typeof v.trueRvSys === "number") v.rvSys = v.trueRvSys;
        flags.notZeroed = false;
        flags.zeroed = true;
        log.push("Re-zeroed at the phlebostatic axis (mid-chest, 4th ICS). Pressures now credible.");
      } else {
        flags.zeroed = true;
        log.push("Transducer already at the phlebostatic axis. Zero confirmed.");
      }
      break;
    case "confirm_wedge":
      if (flags.overwedge || flags.falseWedge) {
        const wasFalse = !!flags.falseWedge && !flags.overwedge;
        if (typeof v.truePcwp === "number") v.pcwp = v.truePcwp;
        else v.pcwp = Math.max(6, (v.paDias ?? 14) - 4);
        flags.overwedge = false;
        flags.falseWedge = false;
        flags.wedgeConfirmed = true;
        log.push(
          wasFalse
            ? "Still a PA tracing. Repositioned — distal sat now 98%, a/v morphology present."
            : "Wedge blood sat 99%. Balloon was overinflated — the 30s number was artifact.",
        );
      } else {
        flags.wedgeConfirmed = true;
        log.push("Wedge confirmed: sat >95%, a/v morphology, fluoro balloon in distal PA.");
      }
      break;
    case "repeat_co":
      flags.coRepeated = true;
      if (flags.tdUnreliable || flags.trSevere) {
        if (typeof v.fickCo === "number") v.co = v.fickCo;
        log.push("Severe TR wrecks thermodilution. Fick CO is the number to trust.");
      } else {
        log.push("Repeat TD: three injections averaged. CO confirmed.");
      }
      break;
    case "wave_review":
      flags.wavesReviewed = true;
      if (flags.tamponade) {
        log.push("RA: blunted y descent. Diastolics equalized RA = RVEDP = PAD = PCWP.");
      } else if (flags.largeV) {
        log.push("PCWP: giant v waves. Mean wedge under-reads LA systolic dump — think MR.");
      } else if (flags.overwedge || flags.falseWedge) {
        log.push("Wedge tracing is damped / still looks like PA. Do not treat that number.");
      } else if (flags.airEmbolus && !flags.airCleared) {
        log.push("High RA, RV strain, low PCWP, crashing EtCO₂. Obstructive — but the timing is a line, not a clot.");
      } else if (flags.rvStrain || flags.massivePe || flags.rvInfarct) {
        log.push("Tall PA, low PCWP, high RA. RV strain pattern. Severe TR may wreck TD.");
      } else if (flags.precapPh) {
        log.push("High PA, PCWP ≤15. Pre-capillary pattern. Measure PVR before you name the group.");
        flags.phClassified = true;
      } else if (flags.postcapPh || flags.hfpef) {
        log.push("High PA with PCWP >15 and PVR ≤2 — isolated post-capillary.");
        flags.phClassified = true;
      } else if (flags.cpcPh) {
        log.push("High PA, PCWP >15, PVR >2 — combined pre- and post-capillary PH.");
        flags.phClassified = true;
      } else if (flags.notZeroed) {
        log.push("Every chamber is impossibly low. Transducer or zero is wrong.");
      } else {
        log.push("Waveforms reviewed end-expiration. Morphology fits the numbers.");
      }
      if (flags.precapPh || flags.postcapPh || flags.cpcPh) flags.phClassified = true;
      break;
    case "echo":
      flags.echoDone = true;
      if (flags.tamponade) log.push("Echo: effusion with chamber collapse. Do not wait on more fluids.");
      else if (flags.airEmbolus && !flags.airCleared)
        log.push("Echo: air in the RV, mill-wheel, D-sign, empty LV. This is venous air, not thrombus.");
      else if (flags.massivePe) log.push("Echo: RV dilated, D-sign, underfilled LV. Obstructive until proven otherwise.");
      else if (flags.rvInfarct) log.push("Echo: RV dilated and hypokinetic, inferior wall out, LV small.");
      else if (flags.largeV) log.push("Echo: severe MR, hyperdynamic LV, pulmonary veins reversed in systole.");
      else if (flags.cardiogenic) log.push("Echo: dilated, poorly thickening LV. Cold and wet until you unload it.");
      else if (flags.highOutput) log.push("Echo: hyperdynamic LV, warm, wide pulse. Look for fistula, liver, thyroid, thiamine.");
      else if (flags.leftToRightShunt) log.push("Echo: atrial-level shunt. Color across the septum.");
      else if (flags.occultHfpef || flags.hfpef) log.push("Echo: thick LV, LA large, E/e′ high. Resting wedge can still look shy.");
      else if (flags.hypovolemia) log.push("Echo: small, hyperdynamic chambers. The tank is empty.");
      else if (flags.sepsis) log.push("Echo: hyperdynamic, vasodilated. Source control is the therapy.");
      else log.push("Echo reviewed — integrate with the tracing.");
      if (flags.precapPh || flags.postcapPh || flags.cpcPh) flags.phClassified = true;
      break;
    case "exercise_rhc":
      flags.exerciseDone = true;
      bump("hr", 38);
      bump("co", 1.3);
      if (flags.occultHfpef || flags.hfpef) {
        bump("pcwp", 14);
        bump("paMean", 16);
        bump("paSys", 22);
        flags.occultRevealed = true;
        log.push("Supine bike: PCWP rose past 25. Occult HFpEF — rest numbers lied.");
      } else if (flags.precapPh) {
        bump("paMean", 18);
        bump("pcwp", 2);
        log.push("Exercise: mPAP climbed, wedge stayed ≤15. Pre-capillary physiology.");
      } else {
        bump("pcwp", 3);
        bump("paMean", 7);
        log.push("Exercise: wedge and PA rose modestly. Not an occult left-atrial problem.");
      }
      break;
    case "shunt_run":
      flags.shuntRunDone = true;
      if (flags.leftToRightShunt) {
        flags.shuntIdentified = true;
        const svc = v.satSvc ?? 68;
        const ivc = v.satIvc ?? 72;
        const raSat = v.satRa ?? 84;
        const paSat = v.satPa ?? 86;
        log.push(
          `Sat run: SVC ${svc}% / IVC ${ivc}% → RA ${raSat}% / PA ${paSat}%. Step-up at the RA — left-to-right shunt.`,
        );
      } else {
        log.push("Sat run: no step-up SVC/IVC → RA/RV/PA. No left-to-right shunt.");
      }
      break;
    case "antibiotics":
      flags.sourceTreated = true;
      log.push("Antibiotics and source control started.");
      break;
    case "escalate_mcs":
      flags.mcsOn = true;
      flags.needsMcs = false;
      bump("co", 1.8);
      bump("map", 16);
      bump("pcwp", -6);
      bump("ra", -4);
      bump("lactate", -1.1);
      log.push("MCS up (Impella / VA-ECMO). Flow and MAP restored — keep unloading the LV.");
      break;
    case "pericardial_drain":
      if (flags.tamponade) {
        flags.tamponade = false;
        flags.drained = true;
        bump("ra", -10);
        bump("pcwp", -8);
        bump("paDias", -6);
        bump("co", 1.6);
        bump("map", 18);
        bump("lactate", -0.8);
        log.push("Pericardium drained. Equalization gone, stroke volume back.");
      } else {
        log.push("No effusion to drain.");
      }
      break;
    case "thrombolysis_path":
      if (flags.airEmbolus) {
        log.push("No clot. This is air. Lytics will not dissolve a bubble — stop the source and Durant.");
      } else if (flags.massivePe) {
        flags.peTreated = true;
        flags.massivePe = false;
        bump("paSys", -18);
        bump("paMean", -14);
        bump("paDias", -8);
        bump("ra", -8);
        bump("co", 1.4);
        bump("map", 14);
        bump("lactate", -0.9);
        log.push("Lytic / catheter-directed path started. PA and RA falling, CO climbing.");
      } else {
        log.push("No massive PE on the current data.");
      }
      break;
    case "clamp_line":
      flags.sourceStopped = true;
      flags.lineClamped = true;
      log.push("Hub occluded / line clamped. No more air in.");
      break;
    case "stop_crrt":
      flags.sourceStopped = true;
      flags.crrtStopped = true;
      log.push("CRRT stopped, circuit clamped. The disconnect was the airway into the vein.");
      break;
    case "durants_maneuver":
      flags.durants = true;
      bump("map", 4);
      bump("co", 0.25);
      log.push("Left-lateral decubitus and Trendelenburg (Durant). Air floats to the RV apex, off the RVOT.");
      break;
    case "aspirate_ra":
      flags.aspirated = true;
      bump("ra", -3);
      bump("co", 0.35);
      bump("map", 6);
      log.push("Air aspirated from the RA / central lumen. Less lock in the RV.");
      break;
    case "high_fio2":
      flags.highFiO2 = true;
      v.spo2 = Math.min(100, (v.spo2 ?? 80) + 8);
      v.etco2 = Math.min(36, (v.etco2 ?? 16) + 4);
      log.push("100% oxygen. Nitrogen washes out of the air lock; bubbles shrink.");
      break;
    default:
      break;
  }

  return { values: v, flags, log };
}

function finishIfDone(caseDef: RhcCase, state: RhcState): RhcState {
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

export function requestHelp(state: RhcState, caseDef: RhcCase): RhcState {
  if (state.outcome !== "playing") return state;
  const level = Math.min(3, state.helpLevel + 1);
  const clue = caseDef.help[level - 1] ?? "Reassess the tracing and the patient together.";
  return {
    ...state,
    helpLevel: level,
    score: Math.max(0, state.score - 8 * level),
    log: [...state.log, `Help L${level}: ${clue}`],
  };
}

export function advanceTick(caseDef: RhcCase, state: RhcState, dtSec = 1.2): RhcState {
  if (state.outcome !== "playing") return state;
  let next: RhcState = {
    ...state,
    tick: state.tick + 1,
    timeSec: state.timeSec + dtSec,
  };
  next = settleAll(caseDef, next, dtSec);
  if (next.timeSec > 100 && next.outcome === "playing") {
    const crashing =
      next.flags.tamponade || next.flags.massivePe || next.flags.needsMcs || (next.flags.airEmbolus && !next.flags.airCleared);
    if (crashing) {
      next = {
        ...next,
        values: {
          ...next.values,
          lactate: Math.min(18, (next.values.lactate ?? 2) + 0.05),
        },
      };
    }
  }
  return finishIfDone(caseDef, next);
}

export function goalProgress(state: RhcState, caseDef: RhcCase) {
  return caseDef.goals.checks.map((c) => {
    const actual = getKey(state, c.key);
    return {
      ...c,
      actual,
      met: checkOp(actual, c.op, c.value, c.value2),
    };
  });
}

export function completeGuided(caseDef: RhcCase, state: RhcState): RhcState {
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
