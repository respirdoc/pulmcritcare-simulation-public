import type { ChangeDelta, ChangeNote } from "@/components/ChangeScreen";
import type { RhcState } from "./types";

type Metric = {
  key: string;
  label: string;
  decimals: number;
  minAbs: number;
  warn?: (value: number) => boolean;
};

const METRICS: Metric[] = [
  { key: "map", label: "MAP", decimals: 0, minAbs: 1, warn: (n) => n < 65 },
  { key: "ra", label: "RA", decimals: 0, minAbs: 1 },
  { key: "pcwp", label: "PCWP", decimals: 0, minAbs: 1 },
  { key: "paMean", label: "PA", decimals: 0, minAbs: 1 },
  { key: "co", label: "CO", decimals: 1, minAbs: 0.15 },
  { key: "ci", label: "CI", decimals: 1, minAbs: 0.1 },
  { key: "svo2", label: "SvO₂", decimals: 0, minAbs: 1, warn: (n) => n < 60 },
  { key: "papi", label: "PAPi", decimals: 2, minAbs: 0.08, warn: (n) => n < 1 },
  { key: "cpo", label: "CPO", decimals: 2, minAbs: 0.04, warn: (n) => n < 0.6 },
  { key: "pvr", label: "PVR", decimals: 1, minAbs: 0.3, warn: (n) => n > 3 },
  { key: "lactate", label: "Lactate", decimals: 1, minAbs: 0.15, warn: (n) => n > 2.2 },
];

const LESSON: Record<string, { body: string; watch: string }> = {
  fluid_bolus: {
    body: "Fluid raises filling pressures. If the patient is empty, cardiac output and MAP rise. If they are already wet, cardiogenic, or in massive PE, the wedge climbs and output does not. Tamponade barely moves.",
    watch: "RA, PCWP, CO, and MAP. Output up means they needed volume.",
  },
  diurese: {
    body: "Diuresis lowers RA and wedge. That helps a wet, failing left heart. It hurts hypovolemia and RV infarct, where the right heart needed the preload.",
    watch: "PCWP down. CO should not fall if they were volume overloaded.",
  },
  stop_fluids: {
    body: "Stopping fluids halts the climb in filling pressure. It does not remove what is already there. Pair it with diuresis if the wedge is high.",
    watch: "PCWP stabilizing.",
  },
  fluid_challenge: {
    body: "A challenge is a question, not a treatment plan. Repeat the wedge and the output. CO up with a small wedge rise is responsive. Wedge up and CO flat is not.",
    watch: "CO versus PCWP.",
  },
  transfuse: {
    body: "Blood raises oxygen content. Output may change little. Mixed venous saturation can rise because delivery improved.",
    watch: "SvO₂ and hemoglobin. Filling pressures should be almost still.",
  },
  vasopressor_up: {
    body: "A vasopressor raises SVR and MAP. Cardiac output can fall if the ventricle was already failing against afterload. It does not treat tamponade or a saddle embolus.",
    watch: "MAP up. CO and wedge if the LV is weak.",
  },
  vasopressor_down: {
    body: "Less afterload. MAP may fall. A failing LV often increases output when SVR comes down.",
    watch: "MAP and CO together.",
  },
  inotrope_up: {
    body: "An inotrope raises contractility. Cardiac output and CPO rise. Filling pressures often fall if the LV can eject. PAPi can improve if the RV responds.",
    watch: "CO, CPO, and PCWP.",
  },
  inotrope_down: {
    body: "Less inotrope, less contractility. Output and CPO fall. This is a wean only when those numbers were already comfortable.",
    watch: "CO and MAP.",
  },
  vasodilator: {
    body: "A systemic vasodilator drops SVR. Blood pressure can fall. Forward output rises in a high-afterload, failing heart. Do not do this to a hypotensive empty patient.",
    watch: "MAP and CO. SVR down.",
  },
  pulm_vasodilator: {
    body: "An inhaled pulmonary vasodilator lowers PVR and unloads the RV. PA pressure and RA may fall, and left filling can improve if the limit was the right heart. It does not fix left-sided failure.",
    watch: "PVR, PA, RA, and PAPi.",
  },
  rezero: {
    body: "A transducer that is not at the phlebostatic axis shifts every pressure by the same amount. Re-zeroing brings RA, RV, PA, and wedge back together. Cardiac output does not change.",
    watch: "All chamber pressures moving as a set.",
  },
  confirm_wedge: {
    body: "An overwedge is damped and falsely high. Confirm with a saturation, fluoro, or the a and v waves. Treating the wrong wedge number leads to the wrong shock category.",
    watch: "Wedge morphology, not just the mean.",
  },
  repeat_co: {
    body: "A repeat output, thermodilution or Fick, checks whether the first number was noise. Fick is more stable when the tricuspid valve is regurgitant.",
    watch: "CO and CI. SvO₂ should agree with the output.",
  },
  wave_review: {
    body: "Read the shape. RA a/x/v/y, an RV with a diastolic dip, a PA with a dicrotic notch, and a wedge with a and v waves. Giant v waves mean the mean wedge lies.",
    watch: "The tracing you have selected.",
  },
  echo: {
    body: "Echo shows tamponade, RV size, and whether the LV is the problem. Put it next to equalization, PAPi, and the wedge.",
    watch: "The echo finding against the chamber numbers.",
  },
  exercise_rhc: {
    body: "Resting numbers can be normal in early disease. Exercise raises flow. A PCWP that shoots up, or a PA pressure that rises out of proportion, unmasks the limit.",
    watch: "PCWP and PA pressure as output rises.",
  },
  shunt_run: {
    body: "An oxygen saturation run looks for a step-up. A jump from vena cava to RA or RV is a left-to-right shunt. Output by Fick depends on those sats.",
    watch: "The saturation step, not the pressures.",
  },
  antibiotics: {
    body: "Distributive shock from sepsis needs source control and antibiotics. Vasopressors hold the pressure. They do not clear the infection.",
    watch: "MAP and lactate over time, not one wedge.",
  },
  escalate_mcs: {
    body: "CPO under about 0.6 W and a rising lactate mean the ventricle is not perfusing itself. Escalating to a pump is the treatment when drugs are maxed.",
    watch: "CPO, lactate, and MAP.",
  },
  pericardial_drain: {
    body: "Tamponade is equalization and a blunted y descent. Draining the pericardium lets the heart fill. RA pressure falls, output and MAP rise.",
    watch: "RA down, CO and MAP up. The y descent returns.",
  },
  thrombolysis_path: {
    body: "Massive PE is a pressure-loaded RV and a low PAPi. Thrombolysis, or embolectomy, is the definitive unload. Fluids and more vasopressor do not remove the clot.",
    watch: "RA, PAPi, and MAP.",
  },
  clamp_line: {
    body: "Venous air keeps entering until the open hub is closed. Clamp or cover it first. Then treat the air that is already in the right heart.",
    watch: "That no more air is being entrained.",
  },
  stop_crrt: {
    body: "An open CRRT circuit can entrain air. Stopping it and clamping the line is the same move as clamping any other venous hub.",
    watch: "The circuit is stopped. Then treat the air already in the heart.",
  },
  durants_maneuver: {
    body: "Left side down and head down floats air toward the RV apex and away from the outflow tract, so the right heart can eject. It does not remove the air.",
    watch: "MAP and the RV pressure after the turn.",
  },
  aspirate_ra: {
    body: "A central lumen sitting in the RA can aspirate air that is still in the right atrium. It is worth doing while the patient is positioned.",
    watch: "Air withdrawn, then MAP.",
  },
  high_fio2: {
    body: "100% oxygen shrinks nitrogen bubbles. It is an adjunct after you have stopped more air from entering. It is not the first move.",
    watch: "SpO₂ and the RV, after the hub is closed.",
  },
};

function flavor(lines: string[]) {
  return lines
    .filter((line) => /worsen|not tolerated|ROSC|fail|counterproductive|Goals met|CODE|equal/i.test(line))
    .join(" ");
}

function deltas(from: RhcState, to: RhcState): ChangeDelta[] {
  const out: ChangeDelta[] = [];
  for (const metric of METRICS) {
    const a = from.values[metric.key] ?? 0;
    const b = to.values[metric.key] ?? 0;
    if (Math.abs(b - a) < metric.minAbs) continue;
    out.push({
      label: metric.label,
      from: a.toFixed(metric.decimals),
      to: b.toFixed(metric.decimals),
      dir: b > a ? "up" : "down",
      warn: metric.warn?.(b),
    });
  }
  return out.slice(0, 7);
}

export function explainRhcAction(id: string, from: RhcState, to: RhcState, lines: string[]): ChangeNote {
  const lesson = LESSON[id];
  const logged = lines.filter((line) => line && !/counterproductive/i.test(line));
  const finding = logged.filter((line) => line.length > 42).join(" ");
  const extra = flavor(lines);
  return {
    title: (logged[0] ?? "Move").split(". ")[0].slice(0, 84),
    body: [lesson?.body, lesson ? finding : logged.join(" "), extra].filter(Boolean).join(" "),
    watch: lesson?.watch ?? "Watch the chamber pressures and the output.",
    deltas: deltas(from, to),
  };
}
