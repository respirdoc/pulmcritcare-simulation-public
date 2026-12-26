import type { ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { ScrollStrip } from "@/components/ScrollStrip";
import { WaveCard } from "@/components/impella/WaveCard";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/impella/principles")({ component: Principles });

const TOC = [
  ["what", "What Impella is"],
  ["smart", "SmartAssist console"],
  ["waves", "AIC waveforms"],
  ["plevel", "P-levels"],
  ["position", "Inlet and outlet"],
  ["suction", "Suction"],
  ["afterload", "Afterload sensitivity"],
  ["purge", "Purge system"],
  ["heme", "Hemolysis"],
  ["shock", "SCAI, CPO, PAPi"],
  ["access", "Limb, bleed, HIT"],
  ["wean", "Weaning"],
  ["ecmella", "ECMELLA"],
  ["devices", "CP, 5.5, RP"],
  ["lab", "How to run a case here"],
] as const;

function Principles() {
  return (
    <AppShell lab="impella">
      <main className="mx-auto max-w-3xl px-4 pb-20 pt-10">
        <p className="text-sm font-medium uppercase tracking-wide text-primary-700">Bedside primer</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          Principles of Impella
        </h1>
        <p className="mt-4 text-base leading-relaxed text-ink-muted">
          Everything you need to finish the lab cases: what a microaxial pump actually does, what
          SmartAssist shows, how to titrate P-levels, and how to recognize suction, malposition,
          afterload limit, purge failure, RV unmasking, and a token ECMELLA — from the pattern,
          not from a number the AIC does not calculate.
        </p>

        <nav aria-label="On this page" className="mt-8 border-y border-rule py-4">
          <p className="text-2xs font-semibold uppercase tracking-wider text-subtle">On this page</p>
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm">
            {TOC.map(([id, label]) => (
              <li key={id}>
                <a href={`#${id}`} className="text-primary-700 underline-offset-2 hover:underline">
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <article className="mt-10 space-y-14 text-base leading-relaxed text-ink-muted">
          <Section id="what" title="A microaxial pump, not a balloon">
            <p>
              Impella is a catheter-mounted <strong className="font-semibold text-ink">microaxial
              pump</strong> that pulls blood from the ventricle and ejects it into the great
              vessel. For the LV devices (CP, 5.5) that means{" "}
              <strong className="font-semibold text-ink">LV → aorta</strong> across the aortic
              valve. For RP it means <strong className="font-semibold text-ink">IVC/RA → PA</strong>.
              It unloads the chamber it sits in and forwards stroke volume. It is not IABP
              counterpulsation and it is not VA-ECMO.
            </p>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>
                <strong className="font-semibold text-ink">Impella CP</strong> — 14-Fr femoral
                percutaneous. Peak flow about 3.5–4 L/min in a filled ventricle.
              </li>
              <li>
                <strong className="font-semibold text-ink">Impella 5.5</strong> — 19-Fr, usually a
                surgical axillary graft. Peak about 5.5–6.2 L/min. Same SmartAssist rules, hungrier
                inlet.
              </li>
              <li>
                <strong className="font-semibold text-ink">Impella RP</strong> — femoral venous,
                inlet in the IVC/RA, outlet in the PA. Forwards a failed RV.
              </li>
              <li>
                <strong className="font-semibold text-ink">ECMELLA</strong> — VA-ECMO plus an LV
                Impella. ECMO is the afterload; Impella is the unload.
              </li>
            </ul>
            <p className="mt-4">
              Abiomed / J&J IFU language is consistent across platforms: confirm position,
              then titrate. The motor does not invent blood.
            </p>
          </Section>

          <Section id="smart" title="What SmartAssist actually shows">
            <p>
              The Automated Impella Controller (AIC) with SmartAssist is the screen you will
              live on. Three traces matter: a red <strong className="font-semibold text-ink">Ao
              placement signal</strong>, a white <strong className="font-semibold text-ink">LV
              estimate</strong>, and a green <strong className="font-semibold text-ink">motor
              current</strong>. Displayed flow is derived from current and P-level. SmartAssist
              can also trend CO and CPO; it still does not print a diagnosis. How to read the
              traces is the next section — it is the skill that separates a titration from a
              guess.
            </p>
            <Table
              heads={["Readout", "What it is", "How you use it"]}
              rows={[
                ["P-level", "The support setting you choose (P1–P9)", "Not RPM. Titrate after position is confirmed."],
                ["Flow (Q)", "Estimated L/min", "Falls with suction, afterload, malposition. Not a promise."],
                ["Placement signal", "Ao (red) + LV (white)", "Morphology tells you which side of the valve the sensor is on."],
                ["Motor current", "Electrical load, green", "Pulsatile = two chambers. Flat = same chamber or no native beat."],
                ["Purge pressure", "Cassette line pressure", "Roughly 300–700 mmHg. Climbing is a cassette problem."],
                ["Purge flow", "mL/h of D5W ± heparin", "Dribble plus high pressure = fix the purge."],
              ]}
            />
          </Section>

          <Section id="waves" title="Reading the AIC waveforms">
            <p>
              The Placement screen is two stacked windows. The lab console is drawn to match the
              real AIC. Learn the pictures here, then open a case and name the tracing before you
              touch P-level. Waveforms are how you decide whether the next click is support,
              volume, a pull-back, a pressor wean — or leaving the catheter alone.
            </p>

            <h3 className="mt-6 text-base font-semibold text-ink">What the screen is for</h3>
            <p className="mt-2">
              SmartAssist is not a diagnosis engine. It is three synchronized pictures of the
              same pump: where the optical sensor sits, what the estimated LV is doing, and how
              hard the motor is working to move blood from one chamber to the other. You use
              them, in that order, to answer four questions:
            </p>
            <ol className="mt-3 list-decimal space-y-2 pl-5">
              <li>Is the catheter across the aortic valve?</li>
              <li>Is the inlet seeing blood, or sucking wall / apparatus / vacuum?</li>
              <li>Is the motor loaded (afterload, clot) or unloaded (no work, no spin)?</li>
              <li>Is there a native beat left, or is the pump the entire circulation?</li>
            </ol>
            <p className="mt-3">
              Displayed flow is derived from motor current and P-level. It will lie if position
              is wrong, if the inlet is empty, or if the motor is no longer moving blood. The
              traces are the ground truth. The number is a guess.
            </p>

            <h3 className="mt-8 text-base font-semibold text-ink">The three traces</h3>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>
                <strong className="font-semibold text-ink">Red Ao (placement signal)</strong> —
                optical sensor at the outlet, where the cannula meets the outflow. When the
                device is seated this is an <em>aortic</em> pressure waveform: upstroke, dicrotic
                notch, diastolic decay. It is <em>not</em> your arterial line. Manage blood
                pressure off a real A-line. The red trace answers “which side of the valve is
                the sensor on?”
              </li>
              <li>
                <strong className="font-semibold text-ink">White LV (SmartAssist estimate)</strong>{" "}
                — not a second transducer. It is derived from the Ao signal plus motor current.
                When seated it should look <em>ventricular</em>: high systolic peak, deep
                diastolic valley. That valley is the visual signature that the inlet is in the
                LV. A white trace that never dives is either the wrong chamber or an LV that is
                still loaded (token ECMELLA, no native beat, afterload clamp).
              </li>
              <li>
                <strong className="font-semibold text-ink">Green motor current</strong> — energy
                the motor is using to move blood, in milliamps. When inlet and outlet sit in two
                different pressure chambers, current is <em>pulsatile</em>: it peaks when the
                aortic valve is open (smaller LV–Ao gradient, more flow through the cannula) and
                falls when the valve is closed. Flat current means both ends of the pump see the
                same chamber — or the ventricle is not contracting. Mean current rising with
                flow stuck is afterload. Mean current falling with flow collapsing is a motor
                that has stopped doing work.
              </li>
            </ul>

            <h3 className="mt-8 text-base font-semibold text-ink">How the traces line up on one beat</h3>
            <p className="mt-2">
              Read them as one cardiac cycle, not three independent graphs. On a seated device:
            </p>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>
                <strong className="font-semibold text-ink">Systole</strong> — white LV peaks
                first. Red Ao upstroke follows. Green motor current rises (easier pump, more
                flow).
              </li>
              <li>
                <strong className="font-semibold text-ink">Early diastole</strong> — red notch,
                then decay. White falls toward its valley. Green current falls.
              </li>
              <li>
                <strong className="font-semibold text-ink">Late diastole</strong> — this is
                where suction declares. A healthy white valley stays a few mmHg above zero and
                recovers before the next beat. A suction valley crashes below zero. Continuous
                suction never recovers.
              </li>
            </ul>
            <p className="mt-3">
              If the three traces no longer share a rhythm, believe arrhythmia or a placement
              signal the AIC has already flagged as unreliable — not a new P-level.
            </p>

            <h3 className="mt-8 text-base font-semibold text-ink">
              Does the LV waveform ever cross the Ao waveform?
            </h3>
            <p className="mt-2">
              This is the native-ejection test. On a seated device, look at whether the white
              LV peak climbs through the red Ao line each beat.
            </p>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>
                <strong className="font-semibold text-ink">White crosses red</strong> — the LV
                generated a higher pressure than the aorta. The aortic valve opened. There is
                leftover native stroke volume on top of pump flow. Red keeps an aortic pulse
                and a notch; green motor current is clearly pulsatile.
              </li>
              <li>
                <strong className="font-semibold text-ink">White never crosses red</strong> —
                the LV never generates enough pressure to open the aortic valve. Native cardiac
                output contributes little (often ~0) to overall cardiac output. Displayed Impella
                flow <em>is</em> the cardiac output. Red collapses to a near-flat line (pulse
                pressure of a few mmHg). White stays ventricular — it still dives in diastole —
                but its systolic peak remains below the Ao line. Green loses most of its pulse
                because there is no AV opening to cycle the load; mean current stays in the
                working band if the pump is actually moving blood.
              </li>
            </ul>
            <p className="mt-3">
              This is not malposition. Red is still aortic (flat, but aortic). White is still
              ventricular. The inlet is doing its job — sometimes so well, at P-8 / P-9 on a
              5.5, that the ventricle is fully unloaded and the valve never opens. Echo will
              show a closed AV and an inlet mid-cavity. Do not pull that catheter.
            </p>
            <p className="mt-3">
              Split it from token ECMELLA: same “AV closed” physics, opposite LV. Token VA
              afterload leaves white <em>diastolic</em> high (the cavity is still loaded). A
              working Impella that has taken over the circulation leaves white diastolic low
              or slightly negative, with high displayed flow and a CO that almost equals pump
              flow.
            </p>

            <h3 className="mt-8 text-base font-semibold text-ink">The numbers next to the traces</h3>
            <Table
              heads={["Box", "What it prints", "What you actually use"]}
              rows={[
                ["Ao 88/72 (76)", "Sys / dias (mean), mmHg", "Morphology first. Mean is not an A-line MAP."],
                ["LV 90/12", "Estimated LV sys / dias", "Diastole is the suction tell. Negative = empty inlet."],
                ["MC 822/738 (762)", "Max / min (mean), mA", "Pulse of current = pulsatility. Mean rising = load. Mean falling = no work."],
                ["Flow 3.8 / 3.0 → 3.3", "Max / min → mean L/min", "Max–min shrinks in suction. Mean stuck low = afterload or position."],
              ]}
            />
            <p className="mt-3">
              Motor-current pulse pressure (max − min) is the fastest “is it across the valve?”
              check. Seated CP at working P is typically tens to a couple of hundred mA of
              pulse. Same-chamber or no-native-beat tracings sit under ~20 mA. Afterload keeps
              the pulse and lifts the <em>mean</em>. Motor failure drops the mean.
            </p>

            <h3 className="mt-8 text-base font-semibold text-ink">One algorithm, every time</h3>
            <ol className="mt-3 list-decimal space-y-2 pl-5">
              <li>
                <strong className="font-semibold text-ink">Is motor current pulsatile?</strong>{" "}
                Yes → the pump is crossing a valve (or you have a beating ventricle). No →
                either both ends are on the same side of the AV, or there is no native
                contraction. You cannot tell those two apart from the green trace alone. Echo.
              </li>
              <li>
                <strong className="font-semibold text-ink">Do Ao and LV look like different
                chambers?</strong> Red aortic + white ventricular = seated. Both ventricular =
                too deep (sensor in the LV). Both aortic = too shallow (sensor in the aorta).
              </li>
              <li>
                <strong className="font-semibold text-ink">Does white ever cross red?</strong>{" "}
                If the LV peak stays below the Ao line, the aortic valve is not opening.
                Native output is negligible. Displayed pump flow is the cardiac output. Echo
                before you call malposition.
              </li>
              <li>
                <strong className="font-semibold text-ink">Look at white diastole.</strong> A
                deep negative valley that recovers by end-diastole is <em>diastolic suction</em>{" "}
                (empty LV). A valley that never recovers is <em>continuous suction</em> (empty,
                obstructed, or against the wall).
              </li>
              <li>
                <strong className="font-semibold text-ink">Look at green mean, not just
                shape.</strong> High mean + low displayed flow = afterload or a working motor
                against a brick wall. Low mean + low flow at the same P = the motor is no
                longer doing work (clot, seized purge, inlet occluded).
              </li>
              <li>
                <strong className="font-semibold text-ink">Then look at the patient.</strong>{" "}
                Suction plus a high CVP and a low PAPi is the RV, not a dry tank. High MAP,
                high motor current, low displayed flow is afterload, not under-P. Equalized
                filling pressures and a swinging septum is tamponade, not “needs volume.”
              </li>
            </ol>

            <h3 className="mt-8 text-base font-semibold text-ink">Atlas at a glance</h3>
            <p className="mt-2">
              Same three traces. The diagnosis is the combination, not any one line.
            </p>
            <Table
              heads={["Pattern", "Red Ao", "White LV", "Green MC", "First move"]}
              rows={[
                ["Seated", "Aortic, notch", "Ventricular valley", "Pulsatile, mid mean", "Titrate P"],
                ["Too deep (in LV)", "Ventricular", "Ventricular", "Flat", "P-2, pull 1 cm"],
                ["Too shallow (in Ao)", "Aortic", "Aortic", "Flat", "P-2, advance 1 cm"],
                ["Hypovolemia", "Aortic", "Diastole < 0, recovers", "Pulses, diastolic chatter", "Ease P, fill, find the leak"],
                ["Continuous suction", "Overlaying white", "Stays negative", "Flat + chatter", "Drop P now, echo"],
                ["RV failure", "Looks like hypovolemia", "Empty LV valley", "Same as suction", "Ease P, treat the RV"],
                ["Tamponade", "Low pulse", "Suction-like", "Low pulse", "Drain. Do not fill blindly."],
                ["High afterload", "Tall aortic", "Valley present", "High mean, pulse kept", "Wean pressor / vasodilate"],
                ["No native ejection", "Flat aortic", "Ventricular, never crosses red", "Small ripple, mid mean", "Echo. Do not pull."],
                ["VT", "Fast spikes", "Fast spikes", "Irregular", "Treat the rhythm"],
                ["Motor failing", "Damped", "Damped, diastole high", "Mean collapsed", "Echo, prepare exchange"],
                ["Token ECMELLA", "PP ~4 mmHg", "Diastolic high", "Barely pulses", "Titrate unload, not P-2"],
                ["RP seated", "PA pulse", "CVP lower", "Pulsatile", "Titrate RP"],
                ["RP failing", "PA pulse gone", "CVP high / overlay", "Flat", "Fix the RV forward"],
              ]}
            />

            <h3 className="mt-10 text-base font-semibold text-ink">What the screen should look like</h3>
            <p className="mt-2">
              Each card is the Placement window (red Ao + white LV, or PA + CVP on RP) over the
              motor-current window (green). Same colors and sweep as the AIC in the lab. Name
              the tracing, then read why.
            </p>
            <nav aria-label="Waveform atlas" className="mt-4 flex flex-wrap gap-x-3 gap-y-1.5 text-sm">
              {[
                ["w-seated", "Seated"],
                ["w-inlv", "Too deep"],
                ["w-inao", "Too shallow"],
                ["w-hypov", "Hypovolemia"],
                ["w-cont", "Continuous suction"],
                ["w-rv", "RV failure"],
                ["w-tamp", "Tamponade"],
                ["w-after", "Afterload"],
                ["w-low", "LV never crosses Ao"],
                ["w-vt", "VT"],
                ["w-motor", "Motor failing"],
                ["w-ecmella", "ECMELLA"],
                ["w-rpok", "RP seated"],
                ["w-rpfail", "RP failing"],
              ].map(([id, label]) => (
                <a key={id} href={`#${id}`} className="text-primary-700 underline-offset-2 hover:underline">
                  {label}
                </a>
              ))}
            </nav>

            <div className="mt-6 space-y-8">
              <WaveCard
                id="w-seated"
                title="Correct position"
                kind="seated"
                ao="88/72 (76)"
                lv="90/12"
                mc="822/738 (762)"
                alarm={null}
              >
                Red is aortic (notch, modest pulse). White is ventricular (dives in diastole).
                Green is pulsatile, mean in the working band (~500–900 mA on a filled CP). Inlet
                mid-LV, outlet above the AV. This is the only tracing you titrate P on. Save it
                as the patient’s baseline — every later alarm is a departure from this picture.
              </WaveCard>

              <WaveCard
                id="w-inlv"
                title="Too deep — Impella in the ventricle"
                kind="in_lv"
                ao="94/12 (39)"
                lv="96/4"
                mc="756/749 (752)"
                alarm="Impella Position in Ventricle"
              >
                Both traces look ventricular. Motor current is a flat line — inlet and outlet
                are in the same chamber, so there is no cyclic load. Displayed flow will lie
                (the algorithm still prints a number). The pigtail and inlet have gone too far
                toward the apex or the mitral apparatus. Drop to P-2. Pull back 1 cm at a time
                under echo or fluoro until the red trace becomes aortic and the green trace
                pulses again. Climbing P here shears cells against the MV.
              </WaveCard>

              <WaveCard
                id="w-inao"
                title="Too shallow — Impella in the aorta"
                kind="in_ao"
                ao="86/68 (74)"
                lv="84/64"
                mc="610/602 (606)"
                alarm="Impella Position in Aorta"
              >
                Both traces look aortic (or the white estimate collapses onto the red). Motor
                current is flat again — same-chamber physics. The pigtail and inlet have come
                back across the valve; the pump is circulating aortic blood into the aorta and
                doing no LV unload. Drop to P-2. Advance 1 cm at a time until a ventricular
                white trace and a pulsatile green current return. Confirm on echo: inlet
                mid-cavity, ~3.5 cm below the AV.
              </WaveCard>

              <WaveCard
                id="w-hypov"
                title="Hypovolemia / over-diuresis — diastolic suction"
                kind="dias_suction"
                ao="98/62 (74)"
                lv="102/−24"
                mc="640/510 (575)"
                alarm="Impella Suction"
              >
                Position is still correct: red looks aortic, green still pulses. The tell is
                white diastole — it crashes below zero in mid-diastole and recovers before the
                next beat. Flow max/min ratio shrinks (the pump only eats for part of the
                cycle). Green often chatters in late diastole. The inlet has nothing to eat
                for part of the beat: bleed, over-diuresis, under-fill, or P that outran
                venous return. Ease P, give volume (or blood), find the leak. Do not climb P.
                Repeated diastolic suction is how plasma-free Hb climbs overnight.
              </WaveCard>

              <WaveCard
                id="w-cont"
                title="Continuous suction — empty or obstructed"
                kind="cont_suction"
                ao="92/76 (81)"
                lv="92/−43"
                mc="480/430 (455)"
                alarm="Impella Suction"
              >
                White stays negative the whole cycle. Red and white start to overlay. Green
                flattens and chatters. This is worse than diastolic suction: completely empty
                LV, inlet against the wall or the mitral apparatus, thrombus / pannus on the
                cage, or P-level that has vacuumed the cavity. Drop P now. Echo before the
                next click — you need to see whether the cavity is small (fill) or the inlet
                is against tissue (reposition). Volume into a normally sized LV that is
                obstructed at the cage just raises CVP.
              </WaveCard>

              <WaveCard
                id="w-rv"
                title="RV failure unmasked — suction with a full right side"
                kind="dias_suction"
                ao="78/58 (65)"
                lv="80/−18"
                mc="590/470 (530)"
                alarm="Impella Suction"
              >
                The Impella tracing looks like hypovolemia — because the LV <em>is</em> empty.
                The RV never filled it. You will not see that on the AIC alone. Turn to the
                bedside: CVP high, PCWP low, PAPi below about 1.0, D-sign on echo, a rising
                lactate that does not match the “dry” story. Treat the RV (inotrope, pulmonary
                vasodilator, inhaled agent, RP). More P-level on an empty LV is hemolysis.
                More fluid into a failing RV is the other way to make it worse. The waveform
                only told you the inlet is hungry. The right heart told you why.
              </WaveCard>

              <WaveCard
                id="w-tamp"
                title="Tamponade — suction physiology, equalized filling"
                kind="dias_suction"
                ao="72/58 (63)"
                lv="76/−14"
                mc="560/430 (495)"
                alarm="Impella Suction"
              >
                Again the AIC looks like an empty LV — the cavity cannot fill against
                pericardial constraint. The giveaway is not on this screen. Equalized RA /
                PCWP, a blunted y descent, a swinging heart, oliguria after a bleed or post-
                cardiotomy. Filling the tank does not fix tamponade and will not restore a
                clean white valley for long. Ease P so the inlet stops chewing wall, then
                drain. If you only treat the suction alarm you will watch the lactate rise
                with a “normal” Impella position.
              </WaveCard>

              <WaveCard
                id="w-after"
                title="High afterload — motor working, flow not"
                kind="afterload"
                ao="118/88 (98)"
                lv="122/16"
                mc="980/820 (900)"
                alarm={null}
              >
                Position is fine. White still dives (the inlet has blood). Green is pulsatile
                but the <em>mean</em> current is high and displayed flow is stuck (P-8, 1.8 L).
                MAP looks reassuring because MAP is flow × SVR. The leftover norepinephrine
                from the shock bolus is now a clamp on an axial pump. Wean the pressor or
                vasodilate. P-9 into a brick wall shears cells and does not unload the LV —
                white diastolic will start to rise as the ventricle stays loaded. This is the
                opposite of motor failure: current up, flow down.
              </WaveCard>

              <WaveCard
                id="w-low"
                title="No native ejection — LV never crosses Ao"
                kind="low_native"
                ao="67/65 (65)"
                lv="61/−4"
                mc="590/570 (580)"
                alarm={null}
              >
                Red is an almost-flat aortic line (here 67/65). White is still ventricular —
                it peaks and dives — but the LV systolic peak stays below the Ao line (61
                versus 67). The left ventricle never generates enough pressure to open the
                aortic valve, so native cardiac output contributes little to overall cardiac
                output. Displayed Impella flow (P-9, ~5.5 L on a 5.5) is essentially the
                cardiac output. Green keeps only a small ripple: there is still a cyclic
                LV–Ao gradient, but no AV opening to make a full current pulse. Mean current
                is in the working band — this pump is moving blood. Echo: inlet mid-cavity,
                outlet above the AV, leaflets closed. Do not pull it. Do not call this
                malposition (red and white are still different chambers). Do not confuse it
                with token ECMELLA (white diastolic would be high, not −4).
              </WaveCard>

              <WaveCard
                id="w-vt"
                title="VT / no fill time"
                kind="vt"
                ao="58/46 (50)"
                lv="64/−8"
                mc="700/520 (610)"
                alarm="Placement Signal Not Reliable"
              >
                Fast, irregular spikes. The AIC will often say the placement signal is not
                reliable — believe it. Every run empties the LV and suction fires, then sinus
                returns and the numbers recover. Climbing P during a burst suctions a quivering
                cavity and writes a hemolysis note. Treat the rhythm (amio, shock if unstable,
                fix K / Mg / ischemia). Come back to P-level after there is a diastole again.
              </WaveCard>

              <WaveCard
                id="w-motor"
                title="Motor failing, thrombosis, or inlet obstruction"
                kind="motor_fail"
                ao="70/58 (62)"
                lv="74/18"
                mc="280/250 (265)"
                alarm={null}
              >
                P-level unchanged, motor current <em>falls</em> and stays low, displayed flow
                collapses. That is the opposite of afterload (high current) and the opposite of
                a healthy seated pump (~500–900 mA depending on P). Think clot in the motor,
                inlet occluded by tissue or thrombus, a dying purge that let blood into the
                gap, or a pump that has stopped spinning. White diastolic creeps up — the LV
                is no longer being unloaded. Echo the inlet, check purge pressure / flow, call
                for exchange or escalate. Do not wean a pump that has already stopped working,
                and do not treat this as “needs more P.”
              </WaveCard>

              <WaveCard
                id="w-ecmella"
                title="ECMELLA — VA afterload, token Impella"
                kind="ecmella"
                ao="68/64 (65)"
                lv="70/28"
                mc="620/580 (600)"
                alarm={null}
              >
                Pulse pressure 4 mmHg. White diastolic is high — the LV is still loaded. Green
                barely pulses because the AV is not opening. Retrograde VA flow is the clamp;
                a P-2 Impella next to 4–5 L of VA is a decoration, not an unload. Titrate
                Impella P until PCWP falls and a pulse returns. If you instead climb into
                suction, VA is over-draining or the RV is out. Wean leftover vasopressor —
                more afterload is the opposite of the job.
              </WaveCard>

              <WaveCard
                id="w-rpok"
                title="Impella RP — seated, forwarding"
                kind="rp_seated"
                ao="34/18 (23)"
                lv="14/10"
                mc="710/630 (670)"
                alarm={null}
              >
                RP’s placement window is PA (red) over CVP (white), not Ao / LV. Pulsatile
                motor current still means the inlet and outlet see two chambers (IVC/RA vs
                PA). A seated RP should drop CVP and raise PA pulse as it forwards the RV.
                Titrate until CVP falls and the LV Impella (if present) stops sucking. The
                LV cannot eject what it never receives.
              </WaveCard>

              <WaveCard
                id="w-rpfail"
                title="Impella RP — not forwarding"
                kind="rp_fail"
                ao="22/16 (18)"
                lv="22/18"
                mc="540/528 (534)"
                alarm={null}
              >
                PA pulse has collapsed onto CVP. Green is flat. The RP is either under-P,
                malpositioned (outlet not in the PA), or pumping into a pulmonary bed that
                will not accept flow. CVP stays high; the LV Impella, if there is one, starts
                to suction. Fix the RP (position, P-level, PE / high PVR) before you blame
                the left-sided pump. Climbing the LV P-level here is how you hemolyze an
                empty left ventricle.
              </WaveCard>
            </div>

            <h3 className="mt-10 text-base font-semibold text-ink">Looks like X, is actually Y</h3>
            <p className="mt-2">
              Several catastrophes share an Impella picture. The AIC names the inlet. You name
              the reason.
            </p>
            <Table
              heads={["AIC picture", "Could be", "What splits them"]}
              rows={[
                ["Diastolic suction", "Hypovolemia, bleed, over-diuresis", "CVP low, small LV, dry exam, falling Hb"],
                ["Diastolic suction", "RV failure", "CVP high, PCWP low, PAPi < ~1, D-sign"],
                ["Diastolic suction", "Tamponade", "Equalized filling, blunted y, swinging heart"],
                ["Diastolic suction", "High PEEP / abdominal pressure", "Vent / abdomen. Drop PEEP or decompress."],
                ["White never crosses red", "Pump-dependent, AV closed", "High pump flow, white diastolic low, echo AV shut"],
                ["White never crosses red", "Token ECMELLA, LV still loaded", "White diastolic high, pulse pressure ~4, VA running"],
                ["Flat green current", "In LV or in Ao", "Both pressure traces look like the same chamber"],
                ["Flat green current", "No native ejection, seated", "Red and white still different; white stays below red"],
                ["Flat green current", "RP not forwarding", "You are on an RP. PA ≈ CVP."],
                ["Low flow, high MAP", "Afterload", "Green mean high, pulse kept, white valley present"],
                ["Low flow, falling MAP", "Motor / clot / purge death", "Green mean collapsed, white diastolic rising"],
                ["Placement not reliable", "VT, CPR, extreme suction", "Look at the patient, not the next P click"],
              ]}
            />

            <h3 className="mt-8 text-base font-semibold text-ink">What waveforms will not tell you</h3>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>They will not distinguish hypovolemia from RV failure or tamponade. You need CVP, PCWP, PAPi, and echo.</li>
              <li>They will not give you a true arterial pressure. Use the A-line. AIC “Ao” is an optical sensor at the outlet.</li>
              <li>They will not diagnose HIT, a cold foot, or a soaking groin. Look at the patient.</li>
              <li>A flat motor current is not a diagnosis. It is a fork: malposition versus no native beat versus a dead motor.</li>
              <li>Displayed flow is not cardiac output. Add leftover native stroke volume, and only after position is honest.</li>
              <li>They will not tell you the inlet is 3.5 cm below the AV. Echo or fluoro does that.</li>
            </ul>
          </Section>

          <Section id="plevel" title="P-levels are not RPM">
            <p>
              You do not set revolutions. You set a <strong className="font-semibold text-ink">P-level</strong>{" "}
              from P-1 (wean / insertion) to P-9 (max). On a filled CP, P-2 is about 1.6 L/min and
              P-8 is about 3.3 L/min — afterload and preload then take their cut. 5.5 numbers are
              higher at the same P; RP numbers live in the CP range but on the right side.
            </p>
            <p className="mt-4">
              Titrate P only after the placement signal is aortic and echo (or fluoro) has the
              inlet mid-cavity. Climbing P into suction, malposition, or a brick-wall SVR shears
              red cells and does not raise effective flow.
            </p>
            <Table
              heads={["P-level", "CP (filled)", "Typical use"]}
              rows={[
                ["P-1 / P-2", "~1.1–1.7 L", "Insertion, wean, brief imaging"],
                ["P-3 – P-5", "~1.9–2.7 L", "Modest support, recovering LV"],
                ["P-6 – P-8", "~2.7–3.3 L", "SCAI C/D working range on CP"],
                ["P-9", "~3.5–4.0 L", "Ceiling. If still shocked, escalate the platform."],
              ]}
            />
          </Section>

          <Section id="position" title="Inlet mid-cavity, outlet above the valve">
            <p>
              For CP / 5.5 the inlet cage belongs in the{" "}
              <strong className="font-semibold text-ink">mid-LV, about 3.5 cm below the aortic
              valve</strong>. The pigtail sits in the LV. The outlet sits in the aorta, above the
              AV. Too shallow: outlet in the LV, no forward work, odd signal. Too deep: inlet
              against the mitral apparatus or the wall, suction and hemolysis.
            </p>
            <p className="mt-4">
              SmartAssist first, then echo. A ventricular placement signal plus a flat-high motor
              current is malposition until imaging says otherwise. Reposition under echo or fluoro.
              Do not climb P on a device sitting in the wrong chamber.
            </p>
          </Section>

          <Section id="suction" title="Suction means the inlet is empty">
            <p>
              The axial pump can only move what the cavity contains. SUCTION on the AIC is the
              Impella equivalent of ECMO chatter: the well is dry. Causes, in the order you should
              think them:
            </p>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>Hypovolemia / over-diuresis / bleed</li>
              <li>RV failure — the LV never fills (watch PAPi and a D-sign)</li>
              <li>Malposition — inlet against wall or MV</li>
              <li>Tamponade or high PEEP / abdominal pressure</li>
              <li>VT / no diastolic fill time</li>
            </ul>
            <p className="mt-4">
              <strong className="font-semibold text-ink">Do not climb P into suction.</strong> Ease
              P-level, restore fill (or treat the RV / rhythm / position), then come back up.
              Repeated suction is how these devices hemolyze.
            </p>
          </Section>

          <Section id="afterload" title="High SVR is a clamp">
            <p>
              Axial pumps are afterload-sensitive. A P-8 CP into an SVR of 2100 may deliver 1.8 L
              with a reassuring MAP — because MAP is flow × resistance. The ventricle is not
              unloaded. Motor current runs high. Wean the leftover norepinephrine or vasodilate.
              Climbing to P-9 into a brick wall just shears cells.
            </p>
          </Section>

          <Section id="purge" title="Purge keeps blood out of the motor">
            <p>
              A dextrose purge (D5W ± unfractionated heparin, or a bicarbonate / heparin-free
              recipe) runs through the motor at a few to a few dozen mL/h. Working purge pressure
              is typically a few hundred mmHg (about 300–700). The point is to keep blood from
              entering the motor gap.
            </p>
            <p className="mt-4">
              A climbing purge pressure with a falling purge flow is a cassette, line, or seal
              problem. Exchange / prime the purge. It is not a P-level problem. Ignore it and the
              motor seizes.
            </p>
          </Section>

          <Section id="heme" title="Hemolysis is shear">
            <p>
              Rising plasma-free Hb, tea-colored urine, falling Hb, drifting motor current. The
              number is a symptom. The cause is almost always suction, malposition, or high P into
              a dry or tight ventricle. Fix the inlet. Transfusion alone does not stop the shear.
            </p>
          </Section>

          <Section id="shock" title="SCAI shock, CPO, and PAPi">
            <p>
              SCAI stages A–E are how adult cardiogenic shock is now spoken. This lab lives in
              C–E. Two numbers from the cath-lab literature belong on the glass:
            </p>
            <p className="mt-4 font-mono text-sm text-ink">
              CPO (W) = MAP × CO / 451
            </p>
            <p className="mt-3">
              Fincke et al. (JACC 2004): CPO below about 0.6 W is the shock cutoff associated with
              mortality. In this lab, CO is approximated as pump flow plus leftover native output
              (~1.2 L when the LV is wrecked). CPO still under 0.6 W on max CP means escalate the
              platform.
            </p>
            <p className="mt-4 font-mono text-sm text-ink">
              PAPi = (PASP − PADP) / RA
            </p>
            <p className="mt-3">
              Korabathina et al. (CCI 2012): PAPi below about 1.0 unmasks an RV that will not feed
              the Impella. Suction + high CVP + low PCWP + a D-sign is this pattern. Support the
              RV. More P-level on an empty LV is how you write a hemolysis note.
            </p>
          </Section>

          <Section id="access" title="The groin, the foot, and the cassette heparin">
            <ul className="list-disc space-y-2 pl-5">
              <li>
                <strong className="font-semibold text-ink">Limb ischemia</strong> — the 14-Fr CP
                sheath occupies the femoral artery. Cool foot, weak Doppler: antegrade / distal
                perfusion sheath now, not after the CK peaks. 5.5 trades groin ischemia for an
                axillary cutdown.
              </li>
              <li>
                <strong className="font-semibold text-ink">Access bleed</strong> — the most common
                Impella complication. Hold purge heparin, pressure / figure-of-eight, transfuse.
                Do not explant a working pump because the dressing is red.
              </li>
              <li>
                <strong className="font-semibold text-ink">HIT</strong> — cassette heparin is
                systemic enough to cause and perpetuate HIT. Day-5 thrombocytopenia and mottling:
                stop every heparin source, switch to bivalirudin (or argatroban), run a
                heparin-free purge.
              </li>
            </ul>
          </Section>

          <Section id="wean" title="Step the P-level down">
            <p>
              Wean by stepping P, not by pulling at P-8. Watch MAP, lactate, CPO, and whether the
              LV dilates on echo. P-2 / P-1 is a wean setting. P-0 is off — do not linger (stasis,
              thrombus). Have a re-escalate plan. One good gas is not a graduation.
            </p>
          </Section>

          <Section id="ecmella" title="VA-ECMO loads the LV. Impella unloads it.">
            <p>
              Femoral VA return is retrograde aortic flow. That afterload can close the aortic
              valve, smoke the LV, and thrombose a still cavity. An Impella across the AV unloads
              that LV and lets the valve open — <em>if</em> you actually titrate it. Danial and
              the ECMELLA series are consistent: token P-2 next to 4–5 L of VA is not an unload.
            </p>
            <p className="mt-4">
              Titrate Impella P until PCWP falls and the AV opens. The inlet still needs volume.
              If you climb into suction, VA is over-draining or the RV is out. Wean leftover
              vasopressor; more afterload is the opposite of the job.
            </p>
          </Section>

          <Section id="devices" title="CP, 5.5, and RP are not interchangeable">
            <Table
              heads={["Device", "Access", "Job", "Ceiling"]}
              rows={[
                ["CP", "14-Fr femoral", "LV → aorta", "~3.5–4 L. Escalate if still shocked."],
                ["5.5", "Axillary graft", "LV → aorta, higher flow / longer support", "~5.5–6 L. Still needs fill."],
                ["RP", "Femoral vein", "IVC/RA → PA (RV forward)", "CVP should fall; LV should fill."],
                ["ECMELLA", "VA + LV Impella", "ECMO for flow, Impella for unload", "Titrate both. Watch the inlet."],
              ]}
            />
          </Section>

          <Section id="lab" title="How to work a case in this lab">
            <p>Same order every time — it is the order that keeps people alive at 03:00.</p>
            <ol className="mt-3 list-decimal space-y-2 pl-5">
              <li>Look at the patient: MAP, lactate, urine, the foot, the urine color, the groin.</li>
              <li>
                Look at the AIC: P-level vs flow, placement signal, motor current, purge pressure.
                Compare signal to what an aortic waveform should look like before you touch P.
              </li>
              <li>
                Name the problem in one sentence (settings too low, suction, malposition, afterload,
                purge, RV, HIT, token ECMELLA…).
              </li>
              <li>Do the matching move. Harmful clicks treat the wrong organ.</li>
              <li>
                If you neglect shock, suction, or a misplaced inlet, the patient will declare —
                pre-arrest, then a fail. There is no ROSC mini-game. Restore MAP and flow.
              </li>
            </ol>
            <p className="mt-4">
              Guided mode forces three decisions. Free play is the same physiology without the
              multiple choice. The debrief is the attending in the doorway.
            </p>
          </Section>
        </article>

        <aside className="mt-14 border-t border-rule pt-6 text-sm leading-relaxed text-subtle">
          <p className="font-semibold text-ink-muted">Sources used for this page</p>
          <p className="mt-2">
            Abiomed / Johnson & Johnson Impella CP, Impella 5.5 with SmartAssist, and Impella
            RP instructions for use (P-levels, inlet 3.5 cm below the AV, purge pressure band,
            placement signal, motor current). SCAI SHOCK stage classification. Fincke et al., JACC
            2004 (cardiac power output = MAP × CO / 451; 0.6 W cutoff). Korabathina et al., Catheter
            Cardiovasc Interv 2012 (PAPi = PA pulse / RA; values below ~1.0 predict RV failure).
            Danial and related ECMELLA series (VA-ECMO raises LV afterload; microaxial unload
            restores AV opening). Access-site bleed, limb ischemia, and HIT-from-purge-heparin
            reviews in the MCS complication literature.
          </p>
        </aside>

        <div className="mt-10 flex flex-wrap gap-3">
          <Link to="/impella/intro">
            <Button>Open the Impella lab</Button>
          </Link>
          <Link to="/impella">
            <Button variant="secondary">Case library</Button>
          </Link>
        </div>
      </main>
    </AppShell>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20">
      <h2 className="text-xl font-semibold tracking-tight text-ink">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Table({ heads, rows }: { heads: string[]; rows: string[][] }) {
  return (
    <ScrollStrip className="mt-5" data-scroll-strip="principles-table">
      <table className="w-full min-w-[28rem] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-primary-100 bg-primary-25">
            {heads.map((h) => (
              <th key={h} className="px-3 py-2.5 font-semibold text-primary-800">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, ri) => (
            <tr key={`${row[0]}-${row[1] ?? ""}-${ri}`} className="border-b border-rule">
              {row.map((cell, i) => (
                <td key={i} className={`px-3 py-2.5 align-top ${i === 0 ? "font-medium text-ink" : ""}`}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </ScrollStrip>
  );
}
