import type { ActionDef, VitalDef, VitalTone } from "./types";

function spo2Tone(v: number): VitalTone {
  if (v < 88) return "crit";
  if (v < 92) return "warn";
  return "ok";
}
function mapTone(v: number): VitalTone {
  if (v < 55) return "crit";
  if (v < 65) return "warn";
  return "ok";
}
function pipTone(v: number): VitalTone {
  if (v >= 40) return "crit";
  if (v >= 32) return "warn";
  return "ok";
}
function pplatTone(v: number): VitalTone {
  if (v >= 30) return "crit";
  if (v >= 26) return "warn";
  return "ok";
}
function phTone(v: number): VitalTone {
  if (v < 7.15 || v > 7.6) return "crit";
  if (v < 7.25 || v > 7.5) return "warn";
  return "ok";
}
function tempTone(v: number): VitalTone {
  if (v >= 40.5 || v < 35) return "crit";
  if (v >= 38.5) return "warn";
  return "ok";
}
function kTone(v: number): VitalTone {
  if (v >= 6.5 || v < 2.8) return "crit";
  if (v >= 5.5) return "warn";
  return "ok";
}

export const vitals: VitalDef[] = [
  { key: "spo2", label: "SpO₂", unit: "%", decimals: 0, tone: (v) => spo2Tone(v), group: "patient" },
  { key: "hr", label: "HR", unit: "/min", decimals: 0, group: "patient" },
  { key: "map", label: "MAP", unit: "mmHg", decimals: 0, tone: (v) => mapTone(v), group: "patient" },
  { key: "cvp", label: "CVP", unit: "mmHg", decimals: 0, group: "patient" },
  { key: "urine", label: "Urine", unit: "mL/h", decimals: 0, group: "patient" },
  { key: "iap", label: "IAP", unit: "mmHg", decimals: 0, group: "patient" },
  { key: "lactate", label: "Lactate", unit: "mmol/L", decimals: 1, group: "patient" },
  { key: "temp", label: "Temp", unit: "°C", decimals: 1, tone: (v) => tempTone(v), group: "patient" },
  { key: "k", label: "K⁺", unit: "mmol/L", decimals: 1, tone: (v) => kTone(v), group: "patient" },
  { key: "pip", label: "PIP", unit: "cm", decimals: 0, tone: (v) => pipTone(v), group: "vent" },
  { key: "pplat", label: "Pplat", unit: "cm", decimals: 0, tone: (v) => pplatTone(v), group: "vent" },
  { key: "peep", label: "PEEP", unit: "cm", decimals: 0, group: "vent" },
  { key: "autoPeep", label: "Auto-PEEP", unit: "cm", decimals: 0, group: "vent" },
  { key: "drivingP", label: "ΔP", unit: "cm", decimals: 0, group: "vent" },
  { key: "vtExhaled", label: "VTe", unit: "mL", decimals: 0, group: "vent" },
  { key: "totalRr", label: "RRtot", unit: "/min", decimals: 0, group: "vent" },
  { key: "ve", label: "VE", unit: "L", decimals: 1, group: "vent" },
  { key: "ph", label: "pH", decimals: 2, tone: (v) => phTone(v), group: "gas" },
  { key: "paco2", label: "PaCO₂", unit: "mmHg", decimals: 0, group: "gas" },
  { key: "pao2", label: "PaO₂", unit: "mmHg", decimals: 0, group: "gas" },
  { key: "etco2", label: "EtCO₂", unit: "mmHg", decimals: 0, group: "gas" },
  { key: "fio2", label: "FiO₂", decimals: 2, group: "gas" },
  { key: "crs", label: "Crs", unit: "mL/cm", decimals: 0, group: "mech" },
  { key: "raw", label: "Raw", unit: "cm·s/L", decimals: 0, group: "mech" },
  { key: "vtKg", label: "mL/kg", decimals: 1, group: "mech" },
  { key: "leakFrac", label: "Leak", decimals: 2, group: "mech" },
];

export const actions: ActionDef[] = [
  { id: "insp_hold", label: "Inspiratory hold", group: "Measure", kind: "button", hint: "No-flow Pplat" },
  { id: "exp_hold", label: "Expiratory hold", group: "Measure", kind: "button", hint: "Total PEEP − set PEEP = auto-PEEP" },
  { id: "abg", label: "ABG", group: "Measure", kind: "button" },
  { id: "echo", label: "Bedside echo", group: "Measure", kind: "button" },
  { id: "cxr", label: "Chest radiograph", group: "Measure", kind: "button" },
  { id: "bladder_pressure", label: "Bladder pressure", group: "Measure", kind: "button", hint: "Intra-abdominal pressure" },
  { id: "mode_vc", label: "Mode VC", group: "Mode", kind: "button" },
  { id: "mode_pc", label: "Mode PC", group: "Mode", kind: "button" },
  { id: "mode_psv", label: "Mode PS/CPAP", group: "Mode", kind: "button" },
  { id: "vt_down", label: "↓ VT", group: "Settings", kind: "button" },
  { id: "vt_up", label: "↑ VT", group: "Settings", kind: "button" },
  { id: "rr_down", label: "↓ RR", group: "Settings", kind: "button" },
  { id: "rr_up", label: "↑ RR", group: "Settings", kind: "button" },
  { id: "fio2_up", label: "↑ FiO₂", group: "Settings", kind: "button" },
  { id: "fio2_down", label: "↓ FiO₂", group: "Settings", kind: "button" },
  { id: "peep_up", label: "↑ PEEP", group: "Settings", kind: "button" },
  { id: "peep_down", label: "↓ PEEP", group: "Settings", kind: "button" },
  { id: "flow_up", label: "↑ Flow", group: "Settings", kind: "button", hint: "VC inspiratory flow" },
  { id: "ti_up", label: "↑ Ti", group: "Settings", kind: "button" },
  { id: "ti_down", label: "↓ Ti", group: "Settings", kind: "button", hint: "Lengthens expiration" },
  { id: "trigger_desens", label: "Desensitize trigger", group: "Settings", kind: "button" },
  { id: "trigger_sens", label: "Sensitise trigger", group: "Settings", kind: "button" },
  { id: "suction", label: "Suction ETT", group: "Airway", kind: "button" },
  { id: "check_cuff", label: "Check cuff", group: "Airway", kind: "button" },
  { id: "fix_cuff", label: "Fix cuff / ETT", group: "Airway", kind: "button" },
  { id: "change_ett", label: "Change ETT", group: "Airway", kind: "button" },
  { id: "check_circuit", label: "Check circuit", group: "Circuit", kind: "button" },
  { id: "drain_circuit", label: "Drain circuit water", group: "Circuit", kind: "button" },
  { id: "fix_circuit", label: "Reseat circuit", group: "Circuit", kind: "button" },
  { id: "disconnect", label: "Disconnect / dump", group: "Circuit", kind: "button", hint: "Allow full expiration if auto-PEEP shock", emergency: true },
  { id: "reconnect", label: "Reconnect", group: "Circuit", kind: "button" },
  { id: "bronchodilator", label: "Bronchodilator", group: "Patient", kind: "button" },
  { id: "sedation_up", label: "↑ Sedation", group: "Patient", kind: "button" },
  { id: "paralyze", label: "Paralyze", group: "Patient", kind: "button" },
  { id: "ng_decompress", label: "NG decompression", group: "Patient", kind: "button" },
  { id: "fluid_bolus", label: "Fluid bolus", group: "Patient", kind: "button" },
  { id: "diurese", label: "Diurese", group: "Patient", kind: "button" },
  { id: "vasopressor_up", label: "↑ Vasopressor", group: "Patient", kind: "button" },
  { id: "needle_decompress", label: "Needle decompress", group: "Crisis", kind: "button", emergency: true },
  { id: "chest_tube", label: "Chest tube", group: "Crisis", kind: "button", emergency: true },
  { id: "paracentesis", label: "Paracentesis", group: "Crisis", kind: "button" },
  { id: "laparotomy", label: "Decompress abdomen", group: "Crisis", kind: "button", emergency: true, hint: "Decompressive laparotomy for ACS" },
  { id: "prone", label: "Prone", group: "Support", kind: "button" },
  { id: "recruit", label: "Recruit / ↑ PEEP strategy", group: "Support", kind: "button" },
  { id: "rv_support", label: "RV support", group: "Support", kind: "button" },
  { id: "dantrolene", label: "Dantrolene 2.5 mg/kg", group: "Crisis", kind: "button", emergency: true, hint: "Malignant hyperthermia — repeat until the crisis breaks" },
  { id: "active_cooling", label: "Active cooling", group: "Crisis", kind: "button" },
  { id: "treat_hyperK", label: "Treat hyperkalemia", group: "Crisis", kind: "button", hint: "Calcium, insulin/glucose, bicarb — not a CCB" },
  { id: "change_circuit", label: "Fresh circuit / charcoal", group: "Crisis", kind: "button", hint: "Stop volatiles. High-flow O₂, new circuit or charcoal filter." },
];
