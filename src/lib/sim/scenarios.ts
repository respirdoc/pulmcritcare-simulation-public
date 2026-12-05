import type { SimCase } from "./types";

/**
 * Bedside handover for each case — the paragraph that sets the stage
 * before the console opens. Short `stem` stays on the case cards.
 */
export const scenarios: Record<string, string> = {
  "ecmo-01":
    "You are called to a freshly cannulated 52-year-old with influenza ARDS, 20 minutes off the table. Fem-jug VV is online. Sats never climbed and the last gas is still a respiratory acidosis. Console: RPM 2500, flow 2.8 L, FdO₂ 0.6, sweep 2 L. The cannulation team has left.",
  "ecmo-02":
    "VV day 1. Overnight they already pushed FdO₂ to 1.0 and RPM to 3800 — flow 4.2 L — and the patient is still sitting at 84%. Pre-oxygenator SvO₂ reads 88%. Membrane ΔP is modest. Post-membrane gas has not been drawn.",
  "ecmo-03":
    "VV-ECMO. Monitor SpO₂ is 92%, but the fellow just hung an ABG: pH 7.10, PaCO₂ 78. Flow 4.0 L, FdO₂ 0.8, sweep still 1.5 L from cannulation. The patient is tachypneic on low vent settings. The RT is asking which knob to turn.",
  "ecmo-04":
    "VV after a big diuresis for wet lungs and some cannula-site oozing. Flow is falling at a fixed RPM, Pven is deeply negative, and the access line chatters with each beat. CVP is 4. The night nurse has already tried spinning faster once.",
  "ecmo-05":
    "Hours into VV. Same RPM, less flow. The ΔP alarm has been chirping for 40 minutes and the membrane looks mottled when you shine a light through it. Gases are slowly drifting the wrong way. ACT 160.",
  "ecmo-06":
    "VA-ECMO. The air-detect alarm just fired and flow collapsed. MAP is falling through the 50s. You can see foam in the tubing.",
  "ecmo-07":
    "Refractory cardiogenic shock, femoral VA started in the cath lab. They left the pump at RPM 2200 / 2.2 L. MAP 52, lactate 6.5, native pulse weak. The cardiologist is asking why the numbers have not improved.",
  "ecmo-08":
    "Femoral VA, native output coming back. The legs are pink and well saturated. Right-hand SpO₂ is 78% and the right-radial ABG is dark. The membrane looks fine. Lower-body sats are in the high 80s.",
  "ecmo-09":
    "VA with rising support. Pulse pressure 6 mmHg, CVP 20, lactate climbing. Adding RPM has not changed the perfusion markers. Yesterday’s echo: aortic valve barely opening, smoke in the LV. The fellow wants more flow “for safety.”",
  "ecmo-10":
    "VV overnight. An hour ago sats were 94%. Now they are falling despite RPM 3900 and FdO₂ 1.0. The patient is febrile, agitated, and picking at the lines. Hb has drifted to 7.5. ΔP is only moderately up.",
  "ecmo-11":
    "VA day 2, large femoral arterial cannula. Systemic MAP is acceptable. The cannulated foot is cooler than the other side, Doppler is weak, and CK is rising. No distal perfusion catheter was placed at cannulation.",
  "ecmo-12":
    "VA. The urine bag is tea-colored. pfHb 65, LDH up, Pven swinging deeply negative at RPM 4000. The flowsheet still says “stable.”",
  "ecmo-13":
    "VV day 3. Cannula sites and the NG tube are oozing. ACT 320, Hb falling through 7, MAP soft. The circuit is flowing well and ΔP is quiet. Hematology has not signed on yet.",
  "ecmo-14":
    "Sudden zero flow on VA. The console is throwing a drive error and the pump head is not spinning. MAP 40 and falling. The backup drive and hand crank are on the crash cart in the room.",
  "ecmo-15":
    "VA, shortly after initiation. CVP climbing, flow falling, pulse pressure narrow. Fluids help for a minute and then don’t. Pven gets more negative as you add RPM.",
  "ecmo-16":
    "VV, FdO₂ already 1.0, patient sats in the low 80s. Post-membrane PaO₂ is only 90 mmHg. ΔP is mildly up. They keep having to raise sweep. Pre-oxy sat is not high.",
  "ecmo-17":
    "VA. MAP 105 on residual pressors, pulse pressure tight, lungs wetter, CVP high. Flow already 4.8 L. The team has been “running high for safety” since last night. The aortic valve is barely opening.",
  "ecmo-18":
    "ARDS on VV with decent gases. CVP is rising, urine has tailed off, and yesterday’s echo showed RV strain. Sats dip when you try to drop the vent further.",
  "ecmo-19":
    "VA. During a turn the arterial cannula comes out. The bed is red, there is air in the line, and there is no effective flow.",
  "ecmo-20":
    "VV day 8. New fevers, white count up, SVR falling, pressor creeping. Gases were stable yesterday. Cultures are pending.",
  "ecmo-21":
    "VV day 10. Native vent is FiO₂ 0.4 / PEEP 10. On the circuit, FdO₂ 0.3 and sweep 1 L, sats 95%, pH 7.40. The team is asking about a wean trial versus pulling it now.",
  "ecmo-22":
    "Femoral VA. Native output is returning and the right hand is desatting. At the same time the cannulated foot is cool with a weak Doppler. MAP is acceptable.",
  "ecmo-23":
    "A 31-Fr dual-lumen cannula went in via the right IJ at 02:00. No echo or fluoro since insertion. RPM 3600, flow 3.9 L, FdO₂ 1.0, SpO₂ 83%, pre-oxy SvO₂ 91%. The return mark is rotated toward the pillow.",
  "ecmo-24":
    "Dual-lumen day 3. Overnight sats were 94%. They sat the patient for PT; now the circuit chatters, Pven is −92, flow fell at the same RPM, and the abdomen is tense. Pre-oxy SvO₂ climbed.",
  "ecmo-25":
    "Fem-fem VA for cardiogenic shock. Native output recovered and the right hand desatted, so the team spliced a RIJ venous return. Right-hand sat is now 93%, but MAP is 52 and falling. Total pump flow 4.6 L. No clamp on the Y. Bedside Doppler: Qven 3.5 L, Qart 1.1 L.",
  "ecmo-26":
    "VV for ARDS. Overnight MAP 48, lactate rising, echo D-sign. An arterial return was Y’d off the post-membrane tubing. Total flow is still 4.3 L. Almost all of it still returns to the RA. The new 17-Fr arterial cannula barely registers.",
  "ecmo-27":
    "Hybrid circuit, both return limbs balanced last night with a flow probe on each. Overnight someone tightened the venous-return gate. Qven 0.3 L, Qart 4.2 L. Right-hand sat is sliding and the venous limb looks dark and sluggish.",
  "ecmo-28":
    "Fem-fem VA, native output returning. Right-hand sat 76%, legs pink. The RIJ is prepped and the Y is on the field — they want a second return. No clamp is out yet. MAP 76 on modest pressor.",
  "ecmo-29":
    "31-Fr dual-lumen. Morning echo: jet on the tricuspid, bicaval seat acceptable. Overnight someone chased a sat of 92% up to RPM 4300. Flow 4.7 L, pre-oxy SvO₂ 86%, Pven −78, pfHb 28, circuit starting to chatter. Patient sat is 84%.",
  "ecmo-30":
    "VV day 4 for viral ARDS. Overnight MAP 46, lactate 4.6, D-sign, cool mottled knees. The arterial sheath is already in. The team wants to add an arterial return onto this circuit. The existing 21-Fr IJ return is still wide open.",
};

export function caseScenario(caseDef: Pick<SimCase, "id" | "stem">): string {
  return scenarios[caseDef.id] ?? caseDef.stem;
}
