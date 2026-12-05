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
function coTone(v: number): VitalTone {
  if (v < 2.4) return "crit";
  if (v < 3.5) return "warn";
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
function pcwpTone(v: number): VitalTone {
  if (v >= 24 || v < 4) return "crit";
  if (v >= 18 || v < 6) return "warn";
  return "ok";
}
function svrTone(v: number): VitalTone {
  if (v < 500 || v > 1800) return "warn";
  return "neutral";
}
function pvrTone(v: number): VitalTone {
  if (v > 3) return "crit";
  if (v > 2) return "warn";
  return "ok";
}

export const vitals: VitalDef[] = [
  { key: "map", label: "MAP", unit: "mmHg", decimals: 0, tone: (v) => mapTone(v), group: "pressures" },
  {
    key: "hr",
    label: "HR",
    unit: "/min",
    decimals: 0,
    tone: (v) => (v < 40 || v > 150 ? "crit" : v < 50 || v > 120 ? "warn" : "neutral"),
    group: "pressures",
  },
  { key: "ra", label: "RA", unit: "mmHg", decimals: 0, group: "pressures" },
  { key: "rvSys", label: "RV sys", unit: "mmHg", decimals: 0, group: "pressures" },
  { key: "paSys", label: "PA sys", unit: "mmHg", decimals: 0, group: "pressures" },
  { key: "paMean", label: "mPAP", unit: "mmHg", decimals: 0, group: "pressures" },
  { key: "pcwp", label: "PCWP", unit: "mmHg", decimals: 0, tone: (v) => pcwpTone(v), group: "pressures" },
  { key: "co", label: "CO", unit: "L/min", decimals: 1, tone: (v) => coTone(v), group: "flows" },
  { key: "ci", label: "CI", unit: "L/min/m²", decimals: 1, group: "flows" },
  { key: "svo2", label: "SvO₂", unit: "%", decimals: 0, group: "flows" },
  {
    key: "spo2",
    label: "SpO₂",
    unit: "%",
    decimals: 0,
    tone: (v) => (v < 88 ? "crit" : v < 92 ? "warn" : "ok"),
    group: "flows",
  },
  {
    key: "etco2",
    label: "EtCO₂",
    unit: "mmHg",
    decimals: 0,
    tone: (v) => (v < 20 ? "crit" : v < 28 ? "warn" : "neutral"),
    group: "flows",
  },
  { key: "urine", label: "UOP", unit: "mL/h", decimals: 0, group: "flows" },
  { key: "svr", label: "SVR", unit: "dyn", decimals: 0, tone: (v) => svrTone(v), group: "calculated" },
  { key: "pvr", label: "PVR", unit: "WU", decimals: 1, tone: (v) => pvrTone(v), group: "calculated" },
  { key: "papi", label: "PAPi", decimals: 1, tone: (v) => papiTone(v), group: "calculated" },
  { key: "cpo", label: "CPO", unit: "W", decimals: 2, tone: (v) => cpoTone(v), group: "calculated" },
  { key: "lactate", label: "Lactate", unit: "mmol/L", decimals: 1, tone: (v) => lacTone(v), group: "calculated" },
];

export const actions: ActionDef[] = [
  { id: "fluid_bolus", label: "Fluid bolus", group: "Volume", kind: "button", hint: "500 mL crystalloid" },
  { id: "diurese", label: "Diurese", group: "Volume", kind: "button" },
  { id: "stop_fluids", label: "Stop fluids", group: "Volume", kind: "button" },
  { id: "fluid_challenge", label: "Fluid challenge", group: "Volume", kind: "button", hint: "500 mL with repeat wedge" },
  { id: "transfuse", label: "Transfuse PRBC", group: "Volume", kind: "button" },
  { id: "vasopressor_up", label: "↑ Vasopressor", group: "Vasoactive", kind: "button" },
  { id: "vasopressor_down", label: "↓ Vasopressor", group: "Vasoactive", kind: "button" },
  { id: "inotrope_up", label: "↑ Inotrope", group: "Vasoactive", kind: "button" },
  { id: "inotrope_down", label: "↓ Inotrope", group: "Vasoactive", kind: "button" },
  { id: "vasodilator", label: "Systemic vasodilator", group: "Vasoactive", kind: "button", hint: "Nitroprusside / nitroglycerin" },
  { id: "pulm_vasodilator", label: "Pulm. vasodilator", group: "Vasoactive", kind: "button", hint: "iNO or inhaled prostacyclin" },
  { id: "rezero", label: "Re-zero transducer", group: "Diagnose", kind: "button", hint: "Phlebostatic axis, mid-chest" },
  { id: "confirm_wedge", label: "Confirm wedge", group: "Diagnose", kind: "button", hint: "Sat, fluoro, waveform" },
  { id: "repeat_co", label: "Repeat CO / Fick", group: "Diagnose", kind: "button" },
  { id: "wave_review", label: "Review waveforms", group: "Diagnose", kind: "button" },
  { id: "echo", label: "Bedside echo", group: "Diagnose", kind: "button" },
  { id: "exercise_rhc", label: "Exercise RHC", group: "Diagnose", kind: "button" },
  { id: "shunt_run", label: "O₂ sat run", group: "Diagnose", kind: "button" },
  { id: "antibiotics", label: "Antibiotics / source", group: "Rescue", kind: "button" },
  { id: "escalate_mcs", label: "Escalate MCS", group: "Rescue", kind: "button", emergency: true, hint: "Impella / VA-ECMO / IABP" },
  { id: "pericardial_drain", label: "Pericardial drain", group: "Rescue", kind: "button", emergency: true },
  { id: "thrombolysis_path", label: "Thrombolysis path", group: "Rescue", kind: "button", emergency: true },
  { id: "clamp_line", label: "Clamp / occlude hub", group: "Rescue", kind: "button", emergency: true, hint: "Stop further venous air" },
  { id: "stop_crrt", label: "Stop CRRT / clamp circuit", group: "Rescue", kind: "button", emergency: true },
  { id: "durants_maneuver", label: "Durant: left lateral + head-down", group: "Rescue", kind: "button", hint: "Air to RV apex, away from the RVOT" },
  { id: "aspirate_ra", label: "Aspirate RA / CVL", group: "Rescue", kind: "button", hint: "Pull air from a central lumen sitting in the RA" },
  { id: "high_fio2", label: "100% oxygen", group: "Rescue", kind: "button", hint: "Nitrogen washout from the air lock" },
];
