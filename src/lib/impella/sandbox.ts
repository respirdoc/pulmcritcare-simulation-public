import type { ChangeDelta, ChangeNote } from "@/components/ChangeScreen";
import type { ImpellaCase, ImpellaMode, ImpellaState } from "./types";

export type { ChangeNote };

const g = (
  assess: ImpellaCase["guided"]["assess"],
  intervene: ImpellaCase["guided"]["intervene"],
  synthesize: ImpellaCase["guided"]["synthesize"],
): ImpellaCase["guided"] => ({ assess, intervene, synthesize });

const dummyQ = { prompt: "", choices: [""], answer: 0 };

/** Seated, filling, stable Impella CP. Not in the case library. */
export const sandboxCase: ImpellaCase = {
  id: "imp-lab",
  title: "Introductory session",
  stem: "A seated Impella CP on a filling ventricle. No suction, no malposition. Turn P-level and watch the AIC, flow, and MAP.",
  difficulty: "intro",
  durationMin: 0,
  mode: "CP",
  initial: {
    map: 74,
    hr: 86,
    lactate: 1.4,
    flow: 2.6,
    pLevel: 5,
    motorCurrent: 520,
    placementSignal: 0.84,
    purgePressure: 450,
    purgeFlow: 14,
    cvp: 12,
    pcwp: 14,
    svr: 1000,
    urine: 50,
    hb: 12,
    pfhb: 6,
    papi: 1.8,
    cpo: 0.9,
    pressors: 1,
    ino: 0,
    nativeCO: 3.2,
    paPulse: 20,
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
  minAbs: number;
  warn?: (to: number) => boolean;
};

const METRICS: Metric[] = [
  { key: "pLevel", label: "P-level", decimals: 0, minAbs: 0.4 },
  { key: "flow", label: "Flow", decimals: 1, minAbs: 0.12, warn: (n) => n < 1.4 },
  { key: "map", label: "MAP", decimals: 0, minAbs: 1, warn: (n) => n < 65 },
  { key: "cpo", label: "CPO", decimals: 2, minAbs: 0.04, warn: (n) => n < 0.6 },
  { key: "pcwp", label: "PCWP", decimals: 0, minAbs: 0.8 },
  { key: "cvp", label: "CVP", decimals: 0, minAbs: 0.8 },
  { key: "motorCurrent", label: "Motor I", decimals: 0, minAbs: 15 },
  { key: "placementSignal", label: "Place", decimals: 2, minAbs: 0.04, warn: (n) => n < 0.65 },
  { key: "lactate", label: "Lactate", decimals: 1, minAbs: 0.15, warn: (n) => n > 2.2 },
  { key: "urine", label: "Urine", decimals: 0, minAbs: 4 },
  { key: "papi", label: "PAPi", decimals: 1, minAbs: 0.15, warn: (n) => n < 1.0 },
  { key: "pfhb", label: "pfHb", decimals: 0, minAbs: 2, warn: (n) => n > 20 },
];

function n(state: ImpellaState, key: string): number {
  return state.values[key] ?? 0;
}

function fmt(value: number, decimals: number) {
  return value.toFixed(decimals);
}

function deviceLabel(mode: string) {
  if (mode === "5.5") return "5.5";
  if (mode === "RP") return "RP";
  return "CP";
}

function modeOf(state: ImpellaState): ImpellaMode {
  const t = state.text.mode;
  if (t === "5.5" || t === "RP" || t === "ecmella" || t === "CP") return t;
  return "CP";
}

function controlTitle(key: string, from: ImpellaState, to: ImpellaState): string {
  const a = from.values;
  const b = to.values;
  switch (key) {
    case "pLevel":
      return `P-${Math.round(a.pLevel ?? 0)} → P-${Math.round(b.pLevel ?? 0)}`;
    case "mode":
      return `Device ${deviceLabel(modeOf(from))} → ${deviceLabel(modeOf(to))}`;
    default:
      return "Setting changed";
  }
}

function teaching(key: string, from: ImpellaState, to: ImpellaState): { body: string; watch: string } {
  const mode = modeOf(to);
  const up = (k: string) => n(to, k) > n(from, k) + 0.05;

  if (key === "pLevel") {
    if (up("pLevel")) {
      return {
        body:
          mode === "RP"
            ? "Higher P-level on RP forwards more RV stroke into the PA. MAP follows LV fill, not RP flow itself. If RA volume is low, flow will not climb — that is suction on the right, not a broken pump."
            : "P-level is not RPM. Each step raises axial flow if the ventricle is filled. MAP and CPO follow. Too high on a dry LV: suction alarm, motor current drops, placement signal wobbles. Do not climb P into an empty cavity.",
        watch:
          mode === "RP"
            ? "RP flow, CVP, and MAP. Placement should stay a PA tracing."
            : "AIC flow and motor current. MAP and CPO. Placement signal stays aortic.",
      };
    }
    return {
      body:
        mode === "RP"
          ? "Lower P-level on RP. Less forward RV support; CVP may rise if the right ventricle was depending on the pump. MAP falls only if LV fill was coming from that RP flow."
          : "Lower P-level. Pump flow falls, LV afterload from the device eases, native ejection may widen the arterial pulse. This is how you wean — MAP, lactate, and CPO have to hold.",
      watch: "Flow down. Watch MAP, CPO, and the arterial pulse.",
    };
  }

  if (key === "mode") {
    if (mode === "5.5") {
      return {
        body: "Impella 5.5: same SmartAssist rules, higher flow ceiling (P8 ≈ 5 L). Inlet still mid-cavity, 3.5 cm below the aortic valve. Afterload still eats flow. Titrate P to perfusion, not to a number on the brochure.",
        watch: "Placement signal aortic. Flow can climb higher than CP before suction.",
      };
    }
    if (mode === "RP") {
      return {
        body: "Impella RP sits in the RA → PA. It unloads the right ventricle; MAP follows whatever the LV can eject. Watch CVP and PAPi, not the left-sided placement waveform. Suction here is an empty RA.",
        watch: "PA placement tracing. CVP down if it is working. MAP is the LV.",
      };
    }
    return {
      body: "Impella CP, femoral. Placement signal should be aortic (peak-to-peak). Motor current tracks load. After the inlet is mid-cavity, P-level is the support knob — P-2 is insertion/wean, not shock.",
      watch: "Aortic placement signal. Flow and MAP as you titrate P.",
    };
  }

  return {
    body: "The pump and the ventricle have a new equilibrium. Read the AIC, then MAP and CPO.",
    watch: "Placement, flow, MAP, CPO.",
  };
}

function metricDeltas(from: ImpellaState, to: ImpellaState): ChangeDelta[] {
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
  return out.slice(0, 7);
}

export function explainImpellaChange(key: string, from: ImpellaState, to: ImpellaState): ChangeNote {
  const { body, watch } = teaching(key, from, to);
  return {
    title: controlTitle(key, from, to),
    body,
    watch,
    deltas: metricDeltas(from, to),
  };
}

const IMPELLA_KNOB: Record<string, string> = {
  p_up: "pLevel",
  p_down: "pLevel",
};

const IMPELLA_LESSON: Record<string, { body: string; watch: string }> = {
  fluid_bolus: {
    body: "Impella flow needs a filled ventricle. A bolus raises preload so the inlet can eject. If the LV was kissing, suction eases and flow rises. If the patient was already wet, you only raised filling pressures.",
    watch: "AIC flow and the suction alarm. CVP or wedge.",
  },
  volume_challenge: {
    body: "A small challenge asks one question: does flow rise, or does CVP just climb? Flow up means the inlet was empty. Pressure up without flow means stop.",
    watch: "Flow versus CVP over the next few seconds.",
  },
  diurese: {
    body: "Diuresis lowers preload. Useful when the LV is loaded. Harmful when the inlet is already sucking — flow will fall.",
    watch: "Flow and the placement signal. Suction means you went too far.",
  },
  transfuse: {
    body: "Blood raises hemoglobin and oxygen delivery at the same pump flow. It does not fix position or afterload.",
    watch: "Hb. Flow should be unchanged.",
  },
  vasopressor_up: {
    body: "A vasopressor raises SVR. An axial pump moves less blood against a higher afterload, so Impella flow can fall even as MAP rises.",
    watch: "MAP up and AIC flow down is the afterload effect.",
  },
  vasopressor_down: {
    body: "Less vasopressor, less afterload. MAP may dip. Impella flow often rises at the same P-level because the aorta is easier to eject into.",
    watch: "Flow and MAP together.",
  },
  inotrope_up: {
    body: "An inotrope increases native ejection. Pulse pressure widens. The LV may compete with the Impella; that is fine if the valve is opening and the patient is perfusing.",
    watch: "Pulse pressure and MAP. Placement should stay aortic.",
  },
  inotrope_down: {
    body: "Less native contractility. The Impella carries more of the output. Pulse pressure narrows.",
    watch: "MAP and CPO. Do not wean the drug and the P-level at once.",
  },
  reduce_afterload: {
    body: "Lowering SVR lets the axial pump deliver more flow at the same P-level. This is the move when flow is low and the aorta is clamped down, not when the ventricle is empty.",
    watch: "AIC flow rising without a P-level change.",
  },
  reposition: {
    body: "The inlet belongs mid-cavity and the outlet above the aortic valve. Against the wall or in the valve, you get suction, hemolysis, and a bad placement signal. Imaging, then a small move.",
    watch: "Placement signal becoming a clean aortic trace. Motor current steady.",
  },
  fix_purge: {
    body: "The purge keeps blood out of the motor. A failed purge is a device emergency: pressure and flow on the purge side have to come back into range or the pump will clot.",
    watch: "Purge pressure and purge flow, not just P-level.",
  },
  echo: {
    body: "Echo localizes the inlet and shows whether the LV is empty, loaded, or the RV has failed. The AIC waveform suggests; the echo confirms.",
    watch: "Inlet position against the placement signal.",
  },
  hold_heparin: {
    body: "Purge heparin can be the bleeding source. Holding it stops that drip. The purge fluid still has to flow, or the motor clots.",
    watch: "Bleeding, and that purge flow continues.",
  },
  switch_bival: {
    body: "Bivalirudin replaces heparin when HIT is the concern. Anticoagulation continues. It does not change pump position or flow.",
    watch: "Anticoagulation effect and bleeding. Flow is separate.",
  },
  rv_support: {
    body: "A failed RV underfills the LV, so a left-sided Impella sucks. Treat the RV — pulmonary vasodilator, inotrope, sometimes an RP — or left-sided flow cannot rise.",
    watch: "CVP down and LV filling. Then AIC flow.",
  },
  escalate_mcs: {
    body: "CP has a ceiling. If the patient is still shocked at the top P-level with a well placed inlet, the next device is a higher-flow pump or VA-ECMO, not another click of P-9.",
    watch: "Lactate, MAP, and CPO. Position should already be correct.",
  },
  distal_perfusion: {
    body: "A large femoral sheath can ischemic the leg. A distal perfusion sheath restores foot flow. It does not change cardiac support.",
    watch: "The leg. MAP will not tell you.",
  },
  antiarrhythmic: {
    body: "VT and VF empty the effective filling of the LV. The Impella cannot flow without a rhythm that fills. Cardioversion or an antiarrhythmic restores preload to the inlet.",
    watch: "The rhythm, then AIC flow.",
  },
  wean_trial: {
    body: "Weaning is a lower P-level while MAP, lactate, and CPO hold. If they do not, go back up. P-2 is a wean or an insertion setting, not a treatment for shock.",
    watch: "MAP, lactate, and CPO at the lower P-level.",
  },
};

function impellaFlavor(lines: string[]) {
  return lines
    .filter((line) =>
      /worsen|not tolerated|ROSC|fail|counterproductive|Goals met|CODE|suction|underfilled|kissing|not mid|loaded/i.test(line),
    )
    .join(" ");
}

export function explainImpellaAction(
  id: string,
  from: ImpellaState,
  to: ImpellaState,
  lines: string[],
): ChangeNote {
  const flavor = impellaFlavor(lines);
  const key = IMPELLA_KNOB[id];
  if (key) {
    const note = explainImpellaChange(key, from, to);
    return flavor ? { ...note, body: `${note.body} ${flavor}` } : note;
  }
  const lesson = IMPELLA_LESSON[id];
  const logged = lines.filter((line) => line && !/→/.test(line) && !/counterproductive/i.test(line));
  const finding = logged.filter((line) => line.length > 42).join(" ");
  return {
    title: (logged[0] ?? "Move").split(". ")[0].slice(0, 84),
    body: [lesson?.body, lesson ? finding : logged.join(" "), flavor].filter(Boolean).join(" "),
    watch: lesson?.watch ?? "Watch the AIC, then MAP and CPO.",
    deltas: metricDeltas(from, to),
  };
}
