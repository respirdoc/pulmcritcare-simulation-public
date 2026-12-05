import type { ImpellaCase } from "./types";

/**
 * Bedside handover for each case — the paragraph that sets the stage
 * before the console opens. Short `stem` stays on the case cards.
 */
export const scenarios: Record<string, string> = {
  "imp-01":
    "Anterior STEMI, shock in the lab, Impella CP just placed from the right femoral. They left it at P-2 “to confirm position.” Placement signal looks aortic. MAP 54 on a modest pressor, lactate 5.2, CPO 0.42, urine a trickle. The implanting team has gone to the next case.",
  "imp-02":
    "CP day 1. Overnight they diuresed three litres for a wet film and a high PCWP. This morning the console is throwing SUCTION. Flow 1.1 L at P-8, CVP 4, motor current sagged. The night nurse already tried one click up.",
  "imp-03":
    "Fresh CP off the table. No echo or fluoro since the last cine. Placement signal looks ventricular, motor current is flat and high at 890 mA, flow 1.7 L at P-7. The fellow is staring at the AIC and reaching for P-8.",
  "imp-04":
    "They left the norepinephrine running after implant. SVR 2100, MAP 92, Impella CP at P-8 — and flow is stuck at 1.8 L. Lactate 3.4. Placement signal looks aortic.",
  "imp-05":
    "CP day 2. The urine bag is tea-colored. pfHb 62, LDH up, motor current drifting. They have been running P-8 with CVP 6 and intermittent suction. The fellow’s plan is “a little more P for safety.”",
  "imp-06":
    "PURGE alarm just now. Pressure 1080 mmHg, purge flow a dribble, cassette luer looks dry. MAP, placement signal, and lactate are otherwise acceptable at P-6.",
  "imp-07":
    "Anterior STEMI, Impella CP at P-7, and the console will not stop suctioning. CVP 19, PCWP 9, PAPi 0.55. Echo from the doorway: D-sign, large RV, LV walls close together.",
  "imp-08":
    "Day 5 on CP. Platelets 38k and falling, toes mottled, HIT ELISA just flipped positive. Flow and position are fine. The purge is still heparinized D5W — “only a little,” the overnight note says.",
  "imp-09":
    "Femoral CP. Systemic MAP is acceptable. Nobody placed an antegrade sheath at implant. The cannulated foot is cooler than the other, Doppler is weak, and the nurse noticed it on the last turn.",
  "imp-10":
    "The groin dressing is soaked through. Hb 6.9 and falling, MAP 58. Placement signal and P-level are fine. Purge heparin is still running.",
  "imp-11":
    "Day 4 after a loaded anterior MI. Native output is back, MAP 78 off pressors, lactate 1.3, CPO 0.92, still sitting at P-8 because “it is going so well.” Echo: AV opening, LV not dilating.",
  "imp-12":
    "Recurrent VT. Every run the console throws SUCTION, MAP dives, then sinus returns and the numbers recover. They already climbed P once during a burst.",
  "imp-13":
    "SCAI D. Impella CP at P-9, flow 3.3 L, MAP 50, lactate 8.1, CPO 0.46, still mottled. Position looks correct.",
  "imp-14":
    "Surgically placed Impella 5.5 via the left axillary yesterday. P-7, flow 2.1 L, SUCTION. CVP 5. Last echo showed a small LV.",
  "imp-15":
    "Inferior STEMI. Impella RP parked at P-3. CVP 22, MAP 56, PAPi 0.7, liver edge down, urine off.",
  "imp-16":
    "VA-ECMO at 4.5 L for refractory shock. Someone dropped in an Impella CP at P-2 “for unload” and left. PCWP 28, pulse pressure 4, smoke in the LV, aortic valve barely opening.",
};

export function caseScenario(caseDef: Pick<ImpellaCase, "id" | "stem">): string {
  return scenarios[caseDef.id] ?? caseDef.stem;
}
