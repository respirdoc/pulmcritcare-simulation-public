import type { ChangeDelta, ChangeNote } from "@/components/ChangeScreen";
import type { VentCase, VentState } from "./types";
import { modeOf } from "./waves";

export type { ChangeNote };

function modeName(mode: string) {
  if (mode === "PC") return "PC";
  if (mode === "PSV") return "PS/CPAP";
  if (mode === "SIMV") return "SIMV (VC) + PS";
  return "VC";
}

const g = (
  assess: VentCase["guided"]["assess"],
  intervene: VentCase["guided"]["intervene"],
  synthesize: VentCase["guided"]["synthesize"],
): VentCase["guided"] => ({ assess, intervene, synthesize });

const dummyQ = {
  prompt: "",
  choices: [""],
  answer: 0,
};

/** Physiologically stable 70 kg PBW patient. Not in the case library. */
export const sandboxCase: VentCase = {
  id: "vent-lab",
  title: "Introductory session",
  stem: "A stable, fully adapted patient on VC. No pathology. Turn a knob and watch the scalars, gases, and vitals.",
  difficulty: "intro",
  durationMin: 0,
  mode: "VC",
  initial: {
    hr: 78,
    map: 82,
    lactate: 1.1,
    cvp: 8,
    urine: 55,
    iap: 8,
    hco3: 24,
    pressors: 0,
    sedation: 1,
    pbw: 70,
    flowLpm: 60,
    ti: 0.9,
    pc: 8,
    ps: 5,
    trigger: 2,
    vt: 420,
    rr: 16,
    fio2: 0.4,
    peep: 5,
    crs: 50,
    raw: 10,
    spo2: 98,
    temp: 36.8,
    k: 4.0,
  },
  help: ["", "", ""],
  goals: { checks: [{ key: "_sandbox", op: "eq", value: -1, label: "" }] },
  debrief: { diagnosis: "", teaching: [], keys: [] },
  guided: g(dummyQ, dummyQ, dummyQ),
};

type Metric = {
  key: string;
  label: string;
  decimals: number;
  unit?: string;
  minAbs: number;
  warn?: (to: number) => boolean;
};

const METRICS: Metric[] = [
  { key: "pip", label: "PIP", decimals: 0, unit: "cm", minAbs: 0.6, warn: (n) => n >= 35 },
  { key: "pplat", label: "Pplat", decimals: 0, unit: "cm", minAbs: 0.6, warn: (n) => n >= 28 },
  { key: "drivingP", label: "ΔP", decimals: 0, unit: "cm", minAbs: 0.6, warn: (n) => n >= 15 },
  { key: "vtExhaled", label: "VTe", decimals: 0, unit: "mL", minAbs: 8 },
  { key: "vtKg", label: "mL/kg", decimals: 1, minAbs: 0.12, warn: (n) => n >= 8 },
  { key: "ve", label: "VE", decimals: 1, unit: "L", minAbs: 0.12 },
  { key: "paco2", label: "PaCO₂", decimals: 0, unit: "mmHg", minAbs: 1, warn: (n) => n >= 50 || n <= 30 },
  { key: "ph", label: "pH", decimals: 2, minAbs: 0.01, warn: (n) => n < 7.25 || n > 7.5 },
  { key: "pao2", label: "PaO₂", decimals: 0, unit: "mmHg", minAbs: 3 },
  { key: "spo2", label: "SpO₂", decimals: 0, unit: "%", minAbs: 0.4, warn: (n) => n < 92 },
  { key: "etco2", label: "EtCO₂", decimals: 0, unit: "mmHg", minAbs: 1 },
  { key: "map", label: "MAP", decimals: 0, unit: "mmHg", minAbs: 1, warn: (n) => n < 65 },
  { key: "autoPeep", label: "Auto-PEEP", decimals: 0, unit: "cm", minAbs: 0.4, warn: (n) => n >= 6 },
];

function n(state: VentState, key: string): number {
  return state.values[key] ?? 0;
}

function fmt(value: number, decimals: number) {
  return value.toFixed(decimals);
}

function controlTitle(key: string, from: VentState, to: VentState): string {
  const a = from.values;
  const b = to.values;
  switch (key) {
    case "vt":
      return `VT ${Math.round(a.vt ?? 0)} → ${Math.round(b.vt ?? 0)} mL`;
    case "rr":
      return `RR ${Math.round(a.rr ?? 0)} → ${Math.round(b.rr ?? 0)} /min`;
    case "fio2":
      return `FiO₂ ${(a.fio2 ?? 0).toFixed(2)} → ${(b.fio2 ?? 0).toFixed(2)}`;
    case "peep":
      return `PEEP ${Math.round(a.peep ?? 0)} → ${Math.round(b.peep ?? 0)} cm H₂O`;
    case "flowLpm":
      return `Flow ${Math.round(a.flowLpm ?? 0)} → ${Math.round(b.flowLpm ?? 0)} L/min`;
    case "ti":
      return `Ti ${(a.ti ?? 0).toFixed(2)} → ${(b.ti ?? 0).toFixed(2)} s`;
    case "pc":
      return `PC ${Math.round(a.pc ?? 0)} → ${Math.round(b.pc ?? 0)} cm H₂O`;
    case "ps":
      return `PS ${Math.round(a.ps ?? 0)} → ${Math.round(b.ps ?? 0)} cm H₂O`;
    case "mode":
      return `Mode ${modeName(modeOf(from))} → ${modeName(modeOf(to))}`;
    default:
      return "Setting changed";
  }
}

function teaching(key: string, from: VentState, to: VentState): { body: string; watch: string } {
  const mode = modeOf(to);
  const up = (k: string) => n(to, k) > n(from, k) + 0.05;
  const ie = to.text.ie ?? "1:2";
  const te = Math.max(0.3, 60 / Math.max(6, n(to, "rr")) - n(to, "ti"));

  if (key === "vt") {
    if (up("vt")) {
      return {
        body: "Larger tidal volume in VC. Volume is set; pressure is the result — Pplat ≈ PEEP + VT/Crs, so PIP and Pplat rise together. Minute ventilation goes up, so PaCO₂ and EtCO₂ will fall. Protective VT is ~6 mL/kg predicted body weight.",
        watch: "Volume scalar taller. Pressure peak higher. PaCO₂ drifting down.",
      };
    }
    return {
      body: "Smaller tidal volume. Stretch falls — PIP, Pplat, and driving pressure come down. Minute ventilation falls, so PaCO₂ will rise unless you raise the rate. That is lung protection, not “under-ventilating,” as long as pH is acceptable.",
      watch: "Volume scalar shorter. Pressure peak lower. PaCO₂ drifting up.",
    };
  }

  if (key === "rr") {
    if (up("rr")) {
      return {
        body: `Faster rate is the other half of minute ventilation, so PaCO₂ falls. Expiratory time shortens (Te ≈ ${te.toFixed(2)} s, I:E ${ie}). If flow never returns to zero before the next breath, you are stacking — auto-PEEP.`,
        watch: "More cycles on the scalars. Te shorter. PaCO₂ down.",
      };
    }
    return {
      body: `Slower rate drops minute ventilation, so PaCO₂ rises. Te lengthens (≈ ${te.toFixed(2)} s, I:E ${ie}) and the lung has more time to empty. That is how you treat auto-PEEP when the problem is a short expiratory time.`,
      watch: "Fewer cycles. Longer expiration. PaCO₂ up.",
    };
  }

  if (key === "fio2") {
    if (up("fio2")) {
      return {
        body: "FiO₂ raises PaO₂ and SpO₂. It does not change the pressure, flow, or volume scalars. Use the lowest FiO₂ that holds SpO₂ — oxygenation is not the same as lung protection.",
        watch: "Scalars unchanged. SpO₂ and PaO₂ on the monitor.",
      };
    }
    return {
      body: "Lower FiO₂. PaO₂ and SpO₂ will fall toward the new alveolar PO₂. The waveforms do not move. On a healthy lung this is usually tolerated; on a shunt it is not.",
      watch: "Scalars unchanged. Watch SpO₂ and PaO₂.",
    };
  }

  if (key === "peep") {
    if (up("peep")) {
      return {
        body: "PEEP is the floor of the pressure scalar. Raising it lifts PIP and Pplat together; driving pressure is unchanged if VT is fixed. PaO₂ often rises as FRC is recruited. MAP can fall if venous return is impeded.",
        watch: "Pressure scalar baseline rises. SpO₂ / PaO₂, then MAP.",
      };
    }
    return {
      body: "Lower PEEP drops the pressure baseline, PIP, and Pplat. Oxygenation may fall if alveoli derecruit. Venous return usually improves, so MAP can rise.",
      watch: "Pressure baseline falls. Watch SpO₂ and MAP.",
    };
  }

  if (key === "flowLpm") {
    if (up("flowLpm")) {
      return {
        body: "On a Servo-U, VC has no flow knob. Flow is VT delivered over the set Ti. A shorter Ti raises that flow: PIP = Pplat + flow × Raw, so PIP rises while Pplat does not, and more of the cycle is left for expiration.",
        watch: "Flow scalar peak higher. PIP up, Pplat same.",
      };
    }
    return {
      body: "Slower inspiratory flow. Resistive pressure falls, so PIP comes down toward Pplat. Inspiration occupies more of the cycle — watch Te, not just the peak.",
      watch: "Flow scalar flatter. PIP closer to Pplat.",
    };
  }

  if (key === "ti") {
    if (up("ti")) {
      return {
        body: `Longer inspiratory time raises mean airway pressure (sometimes PaO₂) but steals from expiration. I:E is now ${ie}. If Te is too short, expiratory flow never reaches zero — that is auto-PEEP.`,
        watch: "Inspiration occupies more of each cycle. I:E tightens.",
      };
    }
    return {
      body: `Shorter Ti lengthens expiration (I:E ${ie}) and, in VC, raises the flow that delivers the set volume. Mean airway pressure falls a little. Use it for auto-PEEP from a long inspiration, and for flow starvation.`,
      watch: "Shorter inspiration. More time for expiratory flow to reach zero.",
    };
  }

  if (key === "pc") {
    if (up("pc")) {
      return {
        body: "In PC, pressure above PEEP is set and tidal volume is the result (VT ≈ PC × Crs). Raising PC raises VTe, minute ventilation, and PIP. PaCO₂ falls if VE rises. Watch that VT does not creep above ~6–8 mL/kg.",
        watch: "Square pressure taller. Volume follows. PaCO₂ down.",
      };
    }
    return {
      body: "Lower pressure-control level. Delivered VT falls because the lung is a capacitor — less driving pressure, less volume. VE falls and PaCO₂ will rise.",
      watch: "Pressure square shorter. Volume down. PaCO₂ up.",
    };
  }

  if (key === "ps") {
    if (up("ps")) {
      return {
        body: "Pressure support is added to PEEP for spontaneous breaths. More PS means a larger VT for the same effort and compliance. VE usually rises; PaCO₂ falls. Over-support can erase drive.",
        watch: "Volume up on PS/CPAP. Flow still decelerating.",
      };
    }
    return {
      body: "Less pressure support. Spontaneous VT shrinks. PaCO₂ will rise if the patient does not increase rate or effort. That is how you wean PS/CPAP.",
      watch: "Smaller PS/CPAP volumes. Watch PaCO₂ and rate.",
    };
  }

  if (key === "mode") {
    if (mode === "PC") {
      return {
        body: "PC: you set pressure above PEEP; VT is the dependent variable. The pressure scalar is square; flow decelerates. If Crs falls, VT falls — unlike VC, where VT is guaranteed and pressure rises instead.",
        watch: "Square pressure. Decelerating flow. Volume follows Crs.",
      };
    }
    if (mode === "PSV") {
      return {
        body: "PS/CPAP: every breath is patient-triggered and flow-cycled. You set PS above PEEP, not a rate (apnea ventilation is the backup). Flow decelerates. VT depends on effort, PS, and Crs.",
        watch: "No mandatory rate. Decelerating flow. VT from effort + PS.",
      };
    }
    return {
      body: "VC: you set tidal volume, rate, and Ti. Pressure is the result. Flow follows VT and Ti — there is no separate flow setting. PIP − Pplat is the resistive pressure (flow × Raw). Pplat − PEEP is the elastic load (VT/Crs).",
      watch: "Square flow. Pressure rises to PIP. Volume is the set VT.",
    };
  }

  return {
    body: "The ventilator and the patient have a new equilibrium. Read the scalars, then the gases.",
    watch: "Pressure, flow, volume, then the ABG.",
  };
}

function metricDeltas(from: VentState, to: VentState): ChangeDelta[] {
  const out: ChangeDelta[] = [];
  for (const m of METRICS) {
    const a = n(from, m.key);
    const b = n(to, m.key);
    if (Math.abs(b - a) < m.minAbs) continue;
    const dir: ChangeDelta["dir"] = b > a + m.minAbs / 3 ? "up" : b < a - m.minAbs / 3 ? "down" : "flat";
    out.push({
      label: m.label,
      from: fmt(a, m.decimals),
      to: fmt(b, m.decimals),
      dir,
      warn: m.warn?.(b),
    });
  }
  const ieFrom = from.text.ie;
  const ieTo = to.text.ie;
  if (ieFrom && ieTo && ieFrom !== ieTo) {
    out.push({ label: "I:E", from: ieFrom, to: ieTo, dir: "flat" });
  }
  return out.slice(0, 7);
}

export function explainVentChange(key: string, from: VentState, to: VentState): ChangeNote {
  const { body, watch } = teaching(key, from, to);
  return {
    title: controlTitle(key, from, to),
    body,
    watch,
    deltas: metricDeltas(from, to),
  };
}

const VENT_KNOB: Record<string, string> = {
  vt_up: "vt",
  vt_down: "vt",
  rr_up: "rr",
  rr_down: "rr",
  fio2_up: "fio2",
  fio2_down: "fio2",
  peep_up: "peep",
  peep_down: "peep",
  flow_up: "flowLpm",
  flow_down: "flowLpm",
  ti_up: "ti",
  ti_down: "ti",
  pc_up: "pc",
  pc_down: "pc",
  ps_up: "ps",
  ps_down: "ps",
  mode_vc: "mode",
  mode_pc: "mode",
  mode_psv: "mode",
};

const VENT_LESSON: Record<string, { body: string; watch: string }> = {
  insp_hold: {
    body: "An inspiratory hold stops flow at the end of the breath. The pressure left is plateau. Driving pressure is Pplat minus total PEEP. That is the stretch the lung actually sees.",
    watch: "Pplat and driving pressure, not the peak.",
  },
  exp_hold: {
    body: "An expiratory hold stops flow at the end of expiration. Pressure above the set PEEP is auto-PEEP. You cannot see it on the ordinary pressure scalar.",
    watch: "Total PEEP minus set PEEP.",
  },
  abg: {
    body: "The blood gas is the result of minute ventilation and oxygenation, not a waveform. PaCO₂ tells you about VE. PaO₂ and SpO₂ tell you about FiO₂, PEEP, and shunt.",
    watch: "pH, PaCO₂, and PaO₂ against the settings you just made.",
  },
  echo: {
    body: "Echo shows RV size, underfilling, and whether high pressure is the right ventricle failing. Pair it with pulse pressure and the ventilator pressures.",
    watch: "RV size against Pplat and blood pressure.",
  },
  cxr: {
    body: "The film shows tube depth, pneumothorax, and white-out. It does not tell you compliance. Read it next to PIP and Pplat.",
    watch: "Tube position and pleural air, then the pressure scalar.",
  },
  bladder_pressure: {
    body: "Bladder pressure estimates intra-abdominal pressure. A tense abdomen raises the diaphragm, drops compliance, and can look like a bad lung.",
    watch: "The pressure number, then Pplat. They move together in abdominal compartment syndrome.",
  },
  trigger_sens: {
    body: "A more sensitive trigger (a smaller number) lets a weak effort start a breath. Too sensitive and the ventilator triggers itself.",
    watch: "Rate above the set rate, and whether efforts are now captured.",
  },
  trigger_desens: {
    body: "A less sensitive trigger ignores small efforts and auto-trigger. A weak patient may then miss breaths.",
    watch: "Patient rate falling, or missed efforts on the pressure trace.",
  },
  suction: {
    body: "Mucus in the tube is resistance. Suction drops airway resistance, so peak pressure falls toward plateau. It does not change compliance.",
    watch: "PIP down, Pplat unchanged, if secretions were the problem.",
  },
  check_cuff: {
    body: "A leaking cuff dumps tidal volume around the tube. You see a set VT and a smaller exhaled VT, often with a low-pressure alarm.",
    watch: "VTe versus set VT.",
  },
  fix_cuff: {
    body: "Sealing the cuff restores delivered volume to the lung. Exhaled VT should match what you set, and the leak alarm should clear.",
    watch: "VTe rising back to the set volume.",
  },
  change_ett: {
    body: "A kinked, bitten, or obstructed tube is a resistor you cannot bronchodilate. A new tube drops peak pressure if the tube itself was the resistance.",
    watch: "PIP falling toward Pplat.",
  },
  check_circuit: {
    body: "A disconnect, a loose connection, or water in the limb changes the volume the patient actually receives. Look at the circuit before you change the mode.",
    watch: "VTe and the pressure scalar. A flat pressure is not a breath.",
  },
  drain_circuit: {
    body: "Water in the expiratory limb adds noise and can false-trigger or raise measured pressure. Draining it cleans the waveform. It is not a treatment for the lung.",
    watch: "A quieter flow scalar. Pressures should not jump.",
  },
  fix_circuit: {
    body: "Reseating a disconnected limb restores ventilation. Until it is seated, alarms and a lost volume are the whole story.",
    watch: "Pressure and volume returning on the next breath.",
  },
  disconnect: {
    body: "Disconnecting lets trapped gas out. In auto-PEEP shock this can restore venous return and blood pressure within seconds. Reconnect once the chest has emptied.",
    watch: "MAP rising as the chest deflates. Then reconnect.",
  },
  reconnect: {
    body: "The patient is back on the ventilator. Set PEEP and rate so you do not immediately restack the auto-PEEP you just dumped.",
    watch: "The first breaths. Expiratory flow should reach zero.",
  },
  bronchodilator: {
    body: "Bronchodilator lowers airway resistance in bronchospasm. Expiratory flow gets further before the next breath, so auto-PEEP and peak pressure fall. Plateau changes less.",
    watch: "Expiratory flow reaching zero. PIP and auto-PEEP.",
  },
  sedation_up: {
    body: "More sedation reduces drive. Double-trigger and flow starvation quiet down. Minute ventilation may fall, so PaCO₂ can rise.",
    watch: "Patient rate and PaCO₂. Synchrony on the scalars.",
  },
  paralyze: {
    body: "Neuromuscular blockade removes patient effort. Asynchrony stops and the set breath is the only breath. It does not treat malignant hyperthermia — that needs dantrolene.",
    watch: "One breath per set cycle. PaCO₂, because drive is gone.",
  },
  ng_decompress: {
    body: "A distended stomach splints the diaphragm. Decompression improves compliance a little and can drop plateau pressure. It is not a treatment for ARDS.",
    watch: "Pplat and tidal volume after the stomach is empty.",
  },
  fluid_bolus: {
    body: "A fluid bolus raises venous return and usually MAP if the patient is volume responsive. In a tense abdomen or a failing RV it can make pressures worse.",
    watch: "MAP and CVP. Pplat if the abdomen was already tight.",
  },
  diurese: {
    body: "Diuresis lowers preload. MAP can fall if the patient needed that volume. Lung water may improve later; it will not change this breath’s resistance.",
    watch: "MAP and urine. SpO₂ only if edema was the shunt.",
  },
  vasopressor_up: {
    body: "A vasopressor raises blood pressure by vasoconstriction. It does not fix auto-PEEP, tension, or abdominal compartment syndrome. Those still need the mechanical problem solved.",
    watch: "MAP. Do not let a higher MAP hide the cause.",
  },
  needle_decompress: {
    body: "Tension pneumothorax is obstructive shock. Needle decompression lets the trapped pleural air out so venous return returns. The ventilator pressures should fall.",
    watch: "MAP up, PIP down, and the trachea back to midline.",
  },
  chest_tube: {
    body: "A chest tube is the definitive drain after decompression. Recurrence of high pressure means the tube is kinked, clamped, or not in the pleura.",
    watch: "PIP and MAP staying improved.",
  },
  paracentesis: {
    body: "Draining ascites drops intra-abdominal pressure. The diaphragm descends, compliance rises, and plateau pressure falls.",
    watch: "Bladder pressure and Pplat.",
  },
  laparotomy: {
    body: "Abdominal compartment syndrome needs the abdomen opened. Compliance and blood pressure both improve once the diaphragm can move. Ventilator tweaks will not do this.",
    watch: "Pplat down and MAP up.",
  },
  prone: {
    body: "Proning redistributes perfusion and often improves oxygenation in severe ARDS. It is a position, not a mode. Watch the tube and lines as you turn.",
    watch: "SpO₂ and PaO₂ over the next minutes. Tube depth.",
  },
  recruit: {
    body: "A recruitment strategy opens collapsed lung with higher mean airway pressure, usually more PEEP. Oxygenation may rise. Blood pressure can fall if venous return is impeded.",
    watch: "SpO₂ up, MAP not crashing.",
  },
  rv_support: {
    body: "High ventilator pressure and hypoxia strain the right ventricle. Supporting the RV — lower the harmful pressure, oxygenate, sometimes an inhaled pulmonary vasodilator — is the treatment, not more fluid by reflex.",
    watch: "Blood pressure and signs of RV failure.",
  },
  dantrolene: {
    body: "Malignant hyperthermia is uncontrolled calcium release in muscle. Only dantrolene stops it. Cooling and hyperkalemia treatment are support, not the antidote.",
    watch: "ETCO₂, temperature, and rigidity falling after the dose.",
  },
  active_cooling: {
    body: "Cooling lowers metabolic rate and temperature. In MH it buys time. It does not replace dantrolene.",
    watch: "Temperature. Keep giving dantrolene until the crisis breaks.",
  },
  treat_hyperK: {
    body: "Hyperkalemia from a hypermetabolic crisis widens the QRS and can arrest the heart. Calcium stabilizes the membrane. Insulin and glucose shift potassium. A calcium-channel blocker is not the treatment.",
    watch: "The ECG and the potassium.",
  },
  change_circuit: {
    body: "Volatile anesthetic left in the circuit keeps driving MH. A fresh circuit, high fresh-gas flow, or charcoal stops the exposure. Then dantrolene still has to be given.",
    watch: "ETCO₂ after the circuit change, and that volatiles are off.",
  },
};

function ventFlavor(lines: string[]) {
  return lines
    .filter((line) =>
      /worsen|not tolerated|ROSC|fail|counterproductive|Goals met|CODE|MH|rigidity|auto-PEEP/i.test(line),
    )
    .join(" ");
}

export function explainVentAction(id: string, from: VentState, to: VentState, lines: string[]): ChangeNote {
  const flavor = ventFlavor(lines);
  const key = VENT_KNOB[id];
  if (key) {
    const note = explainVentChange(key, from, to);
    return flavor ? { ...note, body: `${note.body} ${flavor}` } : note;
  }
  const lesson = VENT_LESSON[id];
  const logged = lines.filter((line) => line && !/→/.test(line) && !/counterproductive/i.test(line));
  const finding = logged.filter((line) => line.length > 42).join(" ");
  return {
    title: (logged[0] ?? "Move").split(". ")[0].slice(0, 84),
    body: [lesson?.body, lesson ? finding : logged.join(" "), flavor].filter(Boolean).join(" "),
    watch: lesson?.watch ?? "Watch the numbers that moved.",
    deltas: metricDeltas(from, to),
  };
}
