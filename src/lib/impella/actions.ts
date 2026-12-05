import type { ActionDef, VitalDef, VitalTone } from "./types";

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
function flowTone(v: number): VitalTone {
  if (v < 1.4) return "crit";
  if (v < 2.0) return "warn";
  return "ok";
}
function cpoTone(v: number): VitalTone {
  if (v < 0.6) return "crit";
  if (v < 0.8) return "warn";
  return "ok";
}
function papiTone(v: number): VitalTone {
  if (v < 1.0) return "crit";
  if (v < 1.5) return "warn";
  return "ok";
}

export const vitals: VitalDef[] = [
  { key: "map", label: "MAP", unit: "mmHg", decimals: 0, tone: (v) => mapTone(v), group: "patient" },
  {
    key: "hr",
    label: "HR",
    unit: "/min",
    decimals: 0,
    tone: (v) => (v < 40 || v > 160 ? "crit" : v > 120 ? "warn" : "neutral"),
    group: "patient",
  },
  { key: "lactate", label: "Lactate", unit: "mmol/L", decimals: 1, tone: (v) => lacTone(v), group: "patient" },
  { key: "cvp", label: "CVP", unit: "mmHg", decimals: 0, group: "patient" },
  { key: "pcwp", label: "PCWP", unit: "mmHg", decimals: 0, group: "patient" },
  { key: "svr", label: "SVR", unit: "dyn", decimals: 0, group: "patient" },
  { key: "urine", label: "Urine", unit: "mL/h", decimals: 0, group: "patient" },
  { key: "papi", label: "PAPi", decimals: 1, tone: (v) => papiTone(v), group: "patient" },
  { key: "cpo", label: "CPO", unit: "W", decimals: 2, tone: (v) => cpoTone(v), group: "patient" },
  { key: "flow", label: "Pump flow", unit: "L/min", decimals: 1, tone: (v) => flowTone(v), group: "device" },
  { key: "pLevel", label: "P-level", decimals: 0, group: "device" },
  {
    key: "motorCurrent",
    label: "Motor I",
    unit: "mA",
    decimals: 0,
    tone: (v) => (v > 900 || v < 250 ? "warn" : "neutral"),
    group: "device",
  },
  {
    key: "placementSignal",
    label: "Place sig",
    decimals: 2,
    tone: (v) => (v < 0.45 ? "crit" : v < 0.65 ? "warn" : "ok"),
    group: "device",
  },
  {
    key: "purgePressure",
    label: "Purge P",
    unit: "mmHg",
    decimals: 0,
    tone: (v) => (v > 800 || v < 200 ? "crit" : v > 700 || v < 300 ? "warn" : "ok"),
    group: "device",
  },
  { key: "purgeFlow", label: "Purge Q", unit: "mL/h", decimals: 0, group: "device" },
  { key: "hb", label: "Hb", unit: "g/dL", decimals: 1, group: "heme" },
  {
    key: "pfhb",
    label: "pfHb",
    unit: "mg/dL",
    decimals: 0,
    tone: (v) => (v > 50 ? "crit" : v > 20 ? "warn" : "ok"),
    group: "heme",
  },
];

export const actions: ActionDef[] = [
  { id: "p_up", label: "↑ P-level", group: "Pump", kind: "button", hint: "Increase Impella P-level" },
  { id: "p_down", label: "↓ P-level", group: "Pump", kind: "button", hint: "Decrease Impella P-level" },
  { id: "fluid_bolus", label: "Fluid bolus", group: "Patient", kind: "button" },
  { id: "diurese", label: "Diurese", group: "Patient", kind: "button" },
  { id: "volume_challenge", label: "Volume challenge", group: "Patient", kind: "button", hint: "Small bolus — watch flow vs CVP" },
  { id: "transfuse", label: "Transfuse PRBC", group: "Patient", kind: "button" },
  { id: "vasopressor_up", label: "↑ Vasopressor", group: "Hemo", kind: "button" },
  { id: "vasopressor_down", label: "↓ Vasopressor", group: "Hemo", kind: "button" },
  { id: "inotrope_up", label: "↑ Inotrope", group: "Hemo", kind: "button" },
  { id: "inotrope_down", label: "↓ Inotrope", group: "Hemo", kind: "button" },
  { id: "reduce_afterload", label: "Reduce afterload", group: "Hemo", kind: "button", hint: "Vasodilate / ease SVR so the axial pump can flow" },
  { id: "reposition", label: "Reposition device", group: "Device", kind: "button", hint: "Inlet mid-cavity, outlet above the AV" },
  { id: "fix_purge", label: "Fix purge system", group: "Device", kind: "button" },
  { id: "echo", label: "Bedside echo", group: "Dx", kind: "button" },
  { id: "hold_heparin", label: "Hold purge heparin", group: "Heme", kind: "button" },
  { id: "switch_bival", label: "Switch to bivalirudin", group: "Heme", kind: "button" },
  { id: "rv_support", label: "Add RV support", group: "Support", kind: "button", hint: "Inhale NO / start RP / inotrope for the RV" },
  { id: "escalate_mcs", label: "Escalate MCS", group: "Support", kind: "button", hint: "CP is maxed — 5.5, VA-ECMO, or Durable" },
  { id: "distal_perfusion", label: "Distal perfusion sheath", group: "Support", kind: "button" },
  { id: "antiarrhythmic", label: "Antiarrhythmic / cardiovert", group: "Support", kind: "button" },
  { id: "wean_trial", label: "Wean trial", group: "Wean", kind: "button" },
];
