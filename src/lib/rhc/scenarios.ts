import type { RhcCase } from "./types";

/**
 * Bedside handover for each case — the paragraph that sets the stage
 * before the console opens. Short `stem` stays on the case cards.
 */
export const scenarios: Record<string, string> = {
  "rhc-01":
    "Night float calls you to a 64-year-old with a duodenal bleed. Two units are hanging; the third is not in the room yet. He is cool, thirsty, and oliguric. The PA catheter shows RA 3, PCWP 6, CO 3.4, SVR high. MAP 58, lactate 3.6. The intern wants dobutamine because CPO looks low.",
  "rhc-02":
    "Anterior STEMI, door-to-balloon three hours ago, stent in the mid-LAD. Cool from the knees down, lungs wet, urine 15 mL in the last hour. RA 14, PCWP 26, CO 2.6, CPO 0.37 W. The fellow has a fluid bag in hand “for the kidneys.”",
  "rhc-03":
    "Nursing-home pneumonia, fever 39.2, bounding pulses, warm hands. MAP 54 on no pressor. CO 8.4, SVR 460, PCWP 10, SvO₂ 78%, lactate 4.4 and climbing. Someone has already ordered an inotrope because “shock means the heart.”",
  "rhc-04":
    "POD 3 after a hemicolectomy. She stood up, clutched her chest, and desatted. Lungs are clear. RA 22, PA 52/32, PCWP 10, CO 2.2, PAPi 0.91. Fluids are already running.",
  "rhc-05":
    "CABG day 1. The night nurse says the CVP climbed, the pulse pressure narrowed, and he looks mottled. Heart sounds are quiet. RA 18, PAD 18, PCWP 18, CO 2.5.",
  "rhc-06":
    "The overnight note says “wedge 34, diurese.” He is sitting up, talking, lungs quiet. PA is 36/16. The wedge tracing looks damped.",
  "rhc-07":
    "Six months of unexplained dyspnea. Echo suggested pulmonary hypertension. At the table: PA 78/32, mean 48, PCWP 11, CO 3.8. The referring team has already written for a nitroprusside trial “to unload.”",
  "rhc-08":
    "Known HFpEF, BMI 38, paroxysmal AFib. Wet to the mid-scapulae. PA mean 32, PCWP 24, CO 4.4. The PH consultant is already on the list.",
  "rhc-09":
    "Years of HFrEF, now “out of proportion” PA pressures. PA 82/36 mean 54, PCWP 22, CO 3.4. The PH clinic is already on the list.",
  "rhc-10":
    "Inferoposterior infarct, new holosystolic murmur, flash pulmonary edema. The digital wedge reads 22. The paper tracing shows large systolic waves to 44. CO 3.2, MAP 68.",
  "rhc-11":
    "INTERMACS 1, second inotrope, pressor climbing. MAP 56, CO 2.1, RA 18, PCWP 26. CPO 0.26 W, PAPi 0.78.",
  "rhc-12":
    "She can climb one flight of stairs and then she cannot. Resting RHC looks almost normal: PA mean 20, PCWP 12, CO 5.2. The referring letter says “not PH, not HFpEF.” The bike is in the room.",
  "rhc-13":
    "End-stage liver disease, warm, bounding, a little jaundiced. CO 9.6, SVR 480, PCWP 20, SvO₂ 80. Someone is still hanging saline “for the creatinine.”",
  "rhc-14":
    "A 28-year-old with a loud fixed-split S2. No fever. Thermodilution CO 7.8. PA sat 86%. Lungs quiet.",
  "rhc-15":
    "Unexplained dyspnea. She cannot exercise — knees will not allow it. Rest PCWP 14, mPAP 22, CO 4.8. The protocol still has a 500 mL challenge on the sheet.",
  "rhc-16":
    "The fellow is proud of the numbers: RA −6, PCWP 0, PA 18/2. MAP is 88 and the patient is sitting there discussing lunch.",
  "rhc-17":
    "Inferior STEMI, atropine already given. Lungs clear, JVP up. RA 18, PCWP 10, PA 28/16, PAPi 0.67, HR 58. Nitroglycerin is in the STEMI bundle on the chart.",
  "rhc-18":
    "Ischemic cardiomyopathy, EF 20%, new fever off a PICC. MAP 58, CO 4.2, SVR 880, PCWP 20, lactate 5.4.",
  "rhc-19":
    "They sat him up to pull the IJ. He took a breath as the hub opened, then gasped. EtCO₂ is 14, MAP 52. RA 20, PA 40/18, PCWP 8, CO 2.0. The hub is still open.",
  "rhc-20":
    "CVVH bag change. Someone cracked the return limb and it hissed. Now he is blue, EtCO₂ 12, MAP 50. RA 19, PCWP 7, CO 1.9. The return limb is still open to the room.",
};

export function caseScenario(caseDef: Pick<RhcCase, "id" | "stem">): string {
  return scenarios[caseDef.id] ?? caseDef.stem;
}
