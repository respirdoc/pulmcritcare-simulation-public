import type { VentCase } from "./types";

/**
 * Bedside handover for each case — the paragraph that sets the stage
 * before the console opens. Short `stem` stays on the case cards.
 */
export const scenarios: Record<string, string> = {
  "vent-01":
    "Fresh intubation after a witnessed aspiration. They started VC 700 mL because “he is a big guy.” He is 5′8″. Predicted body weight is 66 kg. PIP 34. Nobody has done a hold. SpO₂ is acceptable on FiO₂ 0.6 and PEEP 8.",
  "vent-02":
    "Night of a COPD admission. PIP climbed from 28 to 44. The fellow is reaching to drop VT. Inspiratory flow still looks square, the pressure rise is steep at the start of the breath, and you have not done a hold.",
  "vent-03":
    "Bilateral pneumonia, just intubated. FiO₂ 1.0, PEEP 5, SpO₂ 86% and still falling. The last ABG is no better than the pulse ox.",
  "vent-04":
    "You can hear a hiss with every breath from the doorway. Set VT 450, expired VT 260. The volume-time trace does not return to baseline and the FV loop is open. SpO₂ is drifting.",
  "vent-05":
    "Severe COPD on VC. Set RR 22, I:E nearly 1:1 after someone lengthened Ti “for oxygenation.” Expiratory flow never returns to zero. MAP 64 and falling. EtCO₂ is rising.",
  "vent-06":
    "Total rate is twice the set rate. On the flow scalar a second inspiratory pulse starts before expiration has begun. Ti is 0.55 s on VC. Expired volumes are larger than the set VT.",
  "vent-07":
    "A large, distressed man on VC with Ti 1.0 s and VT 480 mL. The pressure scalar is concave during inspiration. He is fighting the machine. PIP is not high.",
  "vent-08":
    "Deeply sedated, almost no visible drive, and the vent keeps firing extra breaths. Set RR 16, total 32. There is a pool of water in the expiratory limb. Tiny oscillations on the flow trace.",
  "vent-09":
    "COPD on PEEP 5. You can see small negative deflections in expiration that never become a breath. He looks like he is working. Expiratory flow does not reach baseline before the next cycle.",
  "vent-10":
    "Five minutes after a central line. Sudden jump in PIP and Pplat, SpO₂ 78%, MAP 52. The trachea looks off-centre and there is no chest rise on the right.",
  "vent-11":
    "ARDS day 1. VT 8 mL/kg because “he looked comfortable.” Driving pressure 22, Pplat 34, PEEP 8, FiO₂ 0.8. The film is wet.",
  "vent-12":
    "Status asthmaticus. Wheeze, RR 20, Ti 1.1 s. The last expiratory hold showed auto-PEEP 16. MAP 50, neck veins up. The bag is hard to squeeze.",
  "vent-13":
    "Massive resuscitation for pancreatitis. The abdomen is tight. PIP and Pplat are both 38, urine 5 mL/h, MAP 56 on rising pressors. Bladder pressure has not been measured. The fellow wants more PEEP for “stiff lungs.”",
  "vent-14":
    "Deeply sedated ARDS on VC. Mandatory breaths look passive — then an effort appears during late inflation and a second cycle follows. Ti is not particularly short.",
  "vent-15":
    "Day 4 after necrotising pneumonia. A chest tube is already in and bubbling with every breath. Inspired VT 480, expired 180. PEEP will not hold. The FV loop is open.",
  "vent-16":
    "Moderate ARDS, PEEP 16, Pplat acceptable, SpO₂ 94%. MAP 54, CVP 18, lactate climbing. From the doorway the RV looks large and the LV looks small.",
  "vent-17":
    "Trauma, 12 litres of product, now labeled “ARDS.” Pplat 36, PEEP 14, oliguria, tense abdomen. The night team already did a recruitment manoeuvre. Bladder pressure has not been measured.",
  "vent-18":
    "Post-cardiotomy, balloon pump in place. Deeply sedated on PS/CPAP. Total rate 34 with almost no visible effort. Expiratory flow trembles in time with the arterial tracing. Flow trigger is 1 L/min.",
  "vent-19":
    "RSI twenty minutes ago with succinylcholine. Masseter was tight and they pushed through. EtCO₂ is 78 despite a minute ventilation that should have dropped it. Temp 39.6, chest rigid, K 6.1, mixed acidosis.",
  "vent-20":
    "PACU after a sevoflurane laparotomy. The transport ventilator is still in use and still smells like gas. EtCO₂ 70, temp 40.1, dark urine, lactate 5.4. They have already turned the rate up once.",
};

export function caseScenario(caseDef: Pick<VentCase, "id" | "stem">): string {
  return scenarios[caseDef.id] ?? caseDef.stem;
}
