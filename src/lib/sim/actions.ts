import type { ActionDef, VitalDef, VitalTone } from "./types";

function spo2Tone(v: number): VitalTone {
  if (v < 80) return "crit";
  if (v < 88) return "warn";
  return "ok";
}
function mapTone(v: number): VitalTone {
  if (v < 55) return "crit";
  if (v < 65) return "warn";
  return "ok";
}
function lacTone(v: number): VitalTone {
  if (v > 4) return "crit";
  if (v > 2.2) return "warn";
  return "ok";
}

export const vitals: VitalDef[] = [
  { key: "spo2", label: "SpO₂", unit: "%", decimals: 0, tone: (v) => spo2Tone(v), group: "patient" },
  { key: "spo2Upper", label: "R-hand SpO₂", unit: "%", decimals: 0, tone: (v) => spo2Tone(v), group: "patient" },
  { key: "map", label: "MAP", unit: "mmHg", decimals: 0, tone: (v) => mapTone(v), group: "patient" },
  {
    key: "hr",
    label: "HR",
    unit: "/min",
    decimals: 0,
    tone: (v) => (v < 40 || v > 160 ? "crit" : v < 50 ? "warn" : "neutral"),
    group: "patient",
  },
  { key: "pp", label: "Pulse P", unit: "mmHg", decimals: 0, group: "patient" },
  { key: "ph", label: "pH", decimals: 2, tone: (v) => (v < 7.2 ? "crit" : v < 7.3 ? "warn" : "ok"), group: "gas" },
  { key: "paco2", label: "PaCO₂", unit: "mmHg", decimals: 0, tone: (v) => (v > 60 ? "crit" : v > 50 ? "warn" : "ok"), group: "gas" },
  { key: "lactate", label: "Lactate", unit: "mmol/L", decimals: 1, tone: (v) => lacTone(v), group: "patient" },
  { key: "flow", label: "ECMO flow", unit: "L/min", decimals: 1, group: "circuit" },
  { key: "qArt", label: "Q art", unit: "L/min", decimals: 1, group: "circuit" },
  { key: "qVen", label: "Q ven ret", unit: "L/min", decimals: 1, group: "circuit" },
  { key: "gateVen", label: "V-clamp open", unit: "%", decimals: 0, group: "circuit" },
  { key: "rpm", label: "RPM", decimals: 0, group: "circuit" },
  { key: "fdo2", label: "FdO₂", decimals: 2, group: "gas" },
  { key: "sweep", label: "Sweep", unit: "L/min", decimals: 1, group: "gas" },
  { key: "deltaP", label: "ΔP", unit: "mmHg", decimals: 0, tone: (v) => (v > 45 ? "crit" : v > 28 ? "warn" : "ok"), group: "circuit" },
  { key: "pven", label: "Pven", unit: "mmHg", decimals: 0, tone: (v) => (v < -80 ? "crit" : v < -50 ? "warn" : "ok"), group: "circuit" },
  { key: "svo2", label: "Pre-oxy SvO₂", unit: "%", decimals: 0, group: "circuit" },
  { key: "cvp", label: "CVP", unit: "mmHg", decimals: 0, group: "patient" },
  { key: "hb", label: "Hb", unit: "g/dL", decimals: 1, group: "patient" },
  { key: "pfhb", label: "pfHb", unit: "mg/dL", decimals: 0, tone: (v) => (v > 50 ? "crit" : v > 20 ? "warn" : "ok"), group: "circuit" },
  { key: "act", label: "ACT", unit: "s", decimals: 0, group: "patient" },
];

export const actions: ActionDef[] = [
  { id: "rpm_up", label: "↑ RPM", group: "Circuit", kind: "button", hint: "Increase pump speed" },
  { id: "rpm_down", label: "↓ RPM", group: "Circuit", kind: "button", hint: "Decrease pump speed" },
  { id: "fdo2_up", label: "↑ FdO₂", group: "Gas", kind: "button" },
  { id: "fdo2_down", label: "↓ FdO₂", group: "Gas", kind: "button" },
  { id: "sweep_up", label: "↑ Sweep", group: "Gas", kind: "button" },
  { id: "sweep_down", label: "↓ Sweep", group: "Gas", kind: "button" },
  { id: "fluid_bolus", label: "Fluid bolus", group: "Patient", kind: "button" },
  { id: "diurese", label: "Diurese / UF", group: "Patient", kind: "button" },
  { id: "transfuse", label: "Transfuse PRBC", group: "Patient", kind: "button" },
  { id: "vasopressor_up", label: "↑ Vasopressor", group: "Hemo", kind: "button" },
  { id: "vasopressor_down", label: "↓ Vasopressor", group: "Hemo", kind: "button" },
  { id: "inotrope_up", label: "↑ Inotrope", group: "Hemo", kind: "button" },
  { id: "inotrope_down", label: "↓ Inotrope", group: "Hemo", kind: "button" },
  { id: "vent_recruit", label: "Improve vent / PEEP", group: "Lungs", kind: "button" },
  { id: "check_cannulas", label: "Check / reposition cannulas", group: "Circuit", kind: "button" },
  { id: "add_drainage", label: "Add drainage cannula", group: "Circuit", kind: "button" },
  { id: "exchange_oxygenator", label: "Exchange oxygenator", group: "Circuit", kind: "button" },
  { id: "cpr", label: "Start CPR", group: "Emergency", kind: "button", emergency: true, hint: "Needed for ROSC on VV" },
  { id: "epi", label: "Epinephrine 1 mg", group: "Emergency", kind: "button", emergency: true },
  { id: "defibrillate", label: "Defibrillate", group: "Emergency", kind: "button", emergency: true },
  { id: "deair_circuit", label: "Clamp & de-air", group: "Emergency", kind: "button", emergency: true },
  { id: "hand_crank", label: "Hand crank / backup", group: "Emergency", kind: "button", emergency: true },
  { id: "lv_unload", label: "LV unload", group: "VA", kind: "button" },
  { id: "distal_perfusion", label: "Distal perfusion cath", group: "VA", kind: "button" },
  { id: "echo", label: "Bedside echo", group: "Dx", kind: "button" },
  { id: "abg_postmem", label: "Post-membrane ABG", group: "Dx", kind: "button" },
  { id: "adjust_anticoag_up", label: "↑ Anticoagulation", group: "Heme", kind: "button" },
  { id: "adjust_anticoag_down", label: "Hold / ↓ AC", group: "Heme", kind: "button" },
  { id: "treat_fever", label: "Treat fever / ↓ VO₂", group: "Patient", kind: "button" },
  { id: "vav_config", label: "Convert to V-AV", group: "VA", kind: "button", hint: "Splice a venous return — then clamp it. RPM is not the split." },
  { id: "vva_config", label: "Add arterial return (V-VA)", group: "VV", kind: "button", hint: "Y an arterial cannula onto VV when the heart fails" },
  { id: "gate_tighten", label: "Tighten V-return clamp", group: "Split", kind: "button", hint: "Hoffman clamp — more flow to the artery" },
  { id: "gate_ease", label: "Ease V-return clamp", group: "Split", kind: "button", hint: "Open the venous return — more upper-body O₂" },
  { id: "wean_trial", label: "Wean trial", group: "Wean", kind: "button" },
];
