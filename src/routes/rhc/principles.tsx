import type { ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { ScrollStrip } from "@/components/ScrollStrip";
import { Button } from "@/components/ui/button";
import { ChannelKey, WaveCard, WaveNav } from "@/components/rhc/WaveCard";

export const Route = createFileRoute("/rhc/principles")({ component: Principles });

const TOC = [
  ["path", "Catheter, balloon, zero"],
  ["waves", "Normal RA / RV / PA / PCWP"],
  ["pcwp", "Abnormal PCWP"],
  ["wedge", "Confirm the wedge"],
  ["co", "Thermodilution vs Fick"],
  ["shock", "Shock profiles"],
  ["forrester", "Forrester / cold-wet"],
  ["cpo", "CPO and PAPi"],
  ["ph", "PH classification"],
  ["vwaves", "v waves / MR"],
  ["tamp", "Tamponade"],
  ["exercise", "Exercise and fluid challenge"],
  ["shunt", "O₂ sat run / shunt"],
  ["highout", "High-output failure"],
  ["mcs", "When to escalate MCS"],
  ["air", "Air embolus"],
  ["lab", "How to run a case here"],
] as const;

function Principles() {
  return (
    <AppShell lab="rhc">
      <main className="mx-auto max-w-3xl px-4 pb-20 pt-10">
        <p className="text-sm font-medium uppercase tracking-wide text-primary-700">Bedside primer</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          Principles of RHC
        </h1>
        <p className="mt-4 text-base leading-relaxed text-ink-muted">
          Everything you need to finish the lab cases: how a Swan-Ganz is zeroed and
          wedged, what each PA-catheter waveform is supposed to look like, how the
          wedge lies, how to name a shock profile, and how CPO, PAPi, and the
          ESC/ERS PH rules keep you from treating the wrong ventricle.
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
          <Section id="path" title="Catheter path, balloon, and the zero">
            <p>
              A balloon-tipped pulmonary-artery catheter is floated from a central vein
              (usually RIJ) through the <strong className="font-semibold text-ink">RA → RV → PA</strong>.
              The distal lumen sits in a PA branch. Inflating the balloon occludes that
              branch so the distal port sees pulmonary-capillary / left-atrial pressure
              (PCWP). Proximal ports read RA (CVP) and, on some catheters, RV.
            </p>
            <p className="mt-4">
              Every number is only as good as the transducer. Zero at the{" "}
              <strong className="font-semibold text-ink">phlebostatic axis</strong>: 4th
              intercostal space, mid-axillary / mid-chest, patient supine. A 10 cm height
              error is about 7.5 mmHg — enough to misclassify pulmonary hypertension or
              invent hypovolemia. If every chamber is impossibly low and the MAP is
              fine, re-zero before you treat.
            </p>
            <p className="mt-4">
              Read pressures at <strong className="font-semibold text-ink">end-expiration</strong>{" "}
              (the moment pleural pressure is closest to zero). Digital means average
              the whole cycle and will lie on a swinging ventilator.
            </p>
          </Section>

          <Section id="waves" title="Normal PA-catheter waveforms">
            <p>
              The console in this lab redraws four traces as the physiology changes.
              Learn the pictures here, then open a case and name the chamber before
              you believe the digital mean. A Swan is only as honest as the waveform
              it is sitting in.
            </p>

            <h3 className="mt-6 text-base font-semibold text-ink">What each port is for</h3>
            <p className="mt-2">
              Four lumens, four jobs. The balloon is only inflated to <em>get</em> to
              the wedge and to confirm it — not to live there.
            </p>
            <Table
              heads={["Port", "Sits in", "What you read", "What it estimates"]}
              rows={[
                ["Proximal / RA", "RA", "CVP: a, x, v, y", "RV preload. Not LV preload."],
                ["RV (if present)", "RV", "RV sys / EDP", "RVEDP should ≈ RA. Peak ≈ PA sys."],
                ["Distal, balloon down", "PA branch", "PA sys / dias / mean, notch", "RV afterload. PAD ≈ PCWP if PVR is low."],
                ["Distal, balloon up", "Occluded PA", "PCWP: delayed a / v", "LA pressure ≈ LVEDP if the MV is open."],
              ]}
            />

            <h3 className="mt-8 text-base font-semibold text-ink">How the four traces line up on one beat</h3>
            <p className="mt-2">
              Read them against the ECG in your head, not as four independent graphs.
            </p>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>
                <strong className="font-semibold text-ink">a wave</strong> follows the P
                wave — atrial kick. On RA it fills the RV. On PCWP it fills the LV.
              </li>
              <li>
                <strong className="font-semibold text-ink">c wave</strong> (often tiny)
                is the AV valve bulging back into the atrium as the ventricle starts
                to contract.
              </li>
              <li>
                <strong className="font-semibold text-ink">x descent</strong> is atrial
                relaxation plus the floor of the atrium being pulled down. Preserved
                in tamponade.
              </li>
              <li>
                <strong className="font-semibold text-ink">v wave</strong> is the atrium
                filling while the AV valve is closed (ventricular systole). Giant v =
                the valve is not competent (TR on RA, MR on PCWP).
              </li>
              <li>
                <strong className="font-semibold text-ink">y descent</strong> is the
                atrium emptying when the valve opens. Blunted in tamponade. Brisk in
                constriction and after a giant v.
              </li>
            </ul>
            <p className="mt-3">
              PCWP is an RA-like tracing, delayed by transit through the pulmonary
              veins: a after QRS, v after T. If your “wedge” still has a dicrotic
              notch, you are in the PA.
            </p>

            <h3 className="mt-8 text-base font-semibold text-ink">Numbers that have to agree</h3>
            <Table
              heads={["Check", "Should be", "If it is not"]}
              rows={[
                ["RV peak vs PA sys", "Nearly equal", "Pulmonic stenosis, or you are not in the PA"],
                ["RVEDP vs RA", "Nearly equal", "Catheter whip, wrong port, or not end-expiratory"],
                ["PCWP vs PAD", "PCWP ≤ PAD", "Overwedge, still in PA, or a giant v you averaged"],
                ["PCWP vs LVEDP", "Close if no MS", "Mitral stenosis (PCWP > LVEDP), stiff LV"],
              ]}
            />

            <ChannelKey />
            <WaveNav
              items={[
                ["w-stack", "All four, seated"],
                ["w-ra", "Normal CVP"],
                ["w-rv", "Normal RV"],
                ["w-pa", "Normal PA"],
                ["w-pcwp", "Normal PCWP"],
              ]}
            />

            <div className="mt-6 space-y-8">
              <WaveCard
                id="w-stack"
                title="Normal float — four chambers, one beat"
                kind="normal"
                channels={["ra", "rv", "pa", "pcwp"]}
                readouts={{ ra: "7", rv: "26/6", pa: "26/12", pcwp: "11" }}
              >
                RA mean in the single digits, a a bit taller than v. RV shoots up from
                a near-zero diastolic and falls back to an EDP that matches RA. PA
                keeps the same systolic peak, adds a dicrotic notch, and its diastolic
                stays well above RVEDP. Wedge is an RA-like tracing at or just under
                PAD. This is the only stack you treat as a baseline.
              </WaveCard>

              <WaveCard
                id="w-ra"
                title="Normal RA / CVP"
                kind="normal"
                channels={["ra"]}
                readouts={{ ra: "7 · a 9 · v 7" }}
              >
                <strong className="font-semibold text-ink">a</strong> — atrial kick
                into the RV (follows P).{" "}
                <strong className="font-semibold text-ink">x</strong> — atrial
                relaxation / descent.{" "}
                <strong className="font-semibold text-ink">v</strong> — atrial filling
                while the tricuspid is closed.{" "}
                <strong className="font-semibold text-ink">y</strong> — emptying into
                the RV when the TV opens. Normally a ≥ v on the right. Mean 3–8 mmHg
                in a euvolemic adult. A blunted y with a preserved x is tamponade
                language. Giant v waves here are TR, not MR.
              </WaveCard>

              <WaveCard
                id="w-rv"
                title="Normal RV"
                kind="normal"
                channels={["rv"]}
                readouts={{ rv: "26/6" }}
              >
                Near-zero diastolic, a rapid systolic upstroke, then a fall almost to
                baseline. There is <em>no</em> dicrotic notch — that is how you know
                you have not reached the PA yet on a float. RVEDP should sit near RA.
                A high, square diastolic plateau that matches RA and PCWP is
                equalization (tamponade / constriction), not a “stiff RV.” Peak RV
                that never matches PA systolic means you are not where you think.
              </WaveCard>

              <WaveCard
                id="w-pa"
                title="Normal PA"
                kind="normal"
                channels={["pa"]}
                readouts={{ pa: "26/12 (17)" }}
              >
                Systolic peak close to RV systolic (no pulmonic stenosis). A dicrotic
                notch as the pulmonic valve closes. Diastolic stays well above RV
                diastolic — the pulmonary vascular bed does not empty the way the RV
                cavity does. Normal is roughly 15–30 / 4–12, mean ≤20. PA diastolic
                is your first check on a claimed wedge: PCWP should be at or just
                below PAD, never above it for long. A tall PA with a low wedge is
                pre-capillary (PE, Group 1 / 3 / 4), not left heart.
              </WaveCard>

              <WaveCard
                id="w-pcwp"
                title="Normal PCWP"
                kind="normal"
                channels={["pcwp"]}
                readouts={{ pcwp: "11 · a 13 · v 12" }}
              >
                An RA-like tracing, slightly delayed: a and v waves, x and y descents.
                Normally a and v are similar; v may be a few mmHg taller. Mean wedge
                6–12 mmHg estimates LA pressure and, when the mitral valve is open
                and there is no MS, LVEDP. Read the waves, not only the digital mean
                — the monitor averages the giant v into a polite 18 and hides acute
                MR. Confirm every surprising wedge (morphology, distal sat, fluoro)
                before you diurese or start a pulmonary vasodilator.
              </WaveCard>
            </div>
          </Section>

          <Section id="pcwp" title="Abnormal PCWP — the tracing that changes therapy">
            <p>
              Most of the harm from a Swan comes from believing a bad wedge. The
              left-atrial tracing is where volume, MR, tamponade, occult HFpEF, and
              artifact all pretend to be each other. Name the <em>shape</em> before
              you name the mean.
            </p>

            <h3 className="mt-6 text-base font-semibold text-ink">A one-pass read of every wedge</h3>
            <ol className="mt-3 list-decimal space-y-2 pl-5">
              <li>
                <strong className="font-semibold text-ink">Is it even a wedge?</strong>{" "}
                a/v morphology, no dicrotic notch, distal sat ≥95%, balloon in a
                distal PA. A leftover PA tracing is the commonest fake.
              </li>
              <li>
                <strong className="font-semibold text-ink">Is it overwedged?</strong>{" "}
                Damped, too high, often above PAD. Deflate, pull a centimeter,
                reinflate gently.
              </li>
              <li>
                <strong className="font-semibold text-ink">Read a and v, not the mean.</strong>{" "}
                Giant v is MR (or a stiff LA). Giant a is MS, a stiff LV, or a cannon
                wave. No a is AF.
              </li>
              <li>
                <strong className="font-semibold text-ink">Read the y descent.</strong>{" "}
                Blunted = tamponade (or MS). Brisk / dip-and-plateau = constriction
                or a giant v emptying.
              </li>
              <li>
                <strong className="font-semibold text-ink">Compare to PAD and RA.</strong>{" "}
                PCWP stays at or below PAD; a wedge above PAD is almost never real. PCWP ≈ RA and a blunted y is
                equalization. PCWP low + RA high is the right heart (PE, RV infarct).
              </li>
            </ol>

            <Table
              heads={["PCWP picture", "Mean", "The tell", "First move"]}
              rows={[
                ["Normal", "6–12", "a ≈ v, y present, ≤ PAD", "Believe it"],
                ["High, preserved a/v", "18–30", "Both waves up, wet lungs", "Unload / diurese"],
                ["Low, small a/v", "<6", "Dry, or the zero is on the floor", "Fill — after you re-zero"],
                ["Giant v", "Mean lies low", "v to 40–50, brisk y", "Afterload ↓. Echo. Surgery if papillary."],
                ["Giant a / cannon a", "Mean middling", "a ≫ v", "MS, stiff LV, or AV dissociation"],
                ["No a wave", "Variable", "Irregular v only", "AF. Do not invent an a."],
                ["Overwedge", "Falsely high", "Damped, often > PAD", "Deflate, withdraw, retry"],
                ["Still in PA", "Looks like PAD", "Notch still there, mixed-venous sat", "You never wedged"],
                ["Tamponade", "Equals RA", "y gone, x kept", "Drain. Do not fill for long."],
                ["Constriction", "Equals RA", "Deep y, square root", "Not tamponade. Imaging / peel."],
                ["Occult HFpEF", "12 at rest", "Jumps on 500 mL or bike", "Do not start Group-1 therapy"],
              ]}
            />

            <WaveNav
              items={[
                ["w-high", "High / wet"],
                ["w-low", "Low / dry"],
                ["w-gv", "Giant v (MR)"],
                ["w-ga", "Large a (MS / stiff)"],
                ["w-cannon", "Cannon a"],
                ["w-af", "AF — no a"],
                ["w-over", "Overwedge"],
                ["w-paish", "Still in the PA"],
                ["w-tampw", "Tamponade"],
                ["w-const", "Constriction"],
                ["w-strainw", "Low wedge, tall PA"],
              ]}
            />

            <div className="mt-6 space-y-8">
              <WaveCard
                id="w-high"
                title="High PCWP — left heart is full"
                kind="high"
                channels={["pcwp"]}
                readouts={{ pcwp: "26 · a 27 · v 29" }}
              >
                Morphology is still honest — a and v are both there, y is present —
                the whole tracing has just been lifted. This is the wet, cold (or
                wet, warm) left heart: infarct, decompensated HFrEF, iatrogenic
                volume. Mean 18–30. PAD is also high; the gradient PAD − PCWP stays
                small. Diurese / unload / afterload-reduce. Do not give a liter for
                the kidneys. A high mean with a giant v on top is MR plus a full LA
                — treat both.
              </WaveCard>

              <WaveCard
                id="w-low"
                title="Low PCWP — empty, or the zero is wrong"
                kind="low"
                channels={["pcwp"]}
                readouts={{ pcwp: "4" }}
              >
                Small a, small v, mean in the low single digits. If RA is also low
                and the patient looks dry, fill (and think blood). If <em>every</em>{" "}
                chamber is impossibly low and the cuff MAP is fine, the transducer
                is on the floor — re-zero at the phlebostatic axis before you invent
                hypovolemia. A low wedge with a <em>high</em> RA is not empty: that
                is PE, RV infarct, or pulmonary vascular disease. Look at the PA
                pulse and the PAPi.
              </WaveCard>

              <WaveCard
                id="w-gv"
                title="Giant v waves — acute MR (or a stiff LA)"
                kind="largeV"
                channels={["pcwp"]}
                readouts={{ pcwp: "mean 22 · v 48" }}
              >
                The digital mean averages the story away. A v wave to 40–50 mmHg
                after an infarct is acute MR until echo disagrees — papillary muscle
                or ischemic leaflet. Less often a non-compliant LA (diastolic HF,
                MS). The y descent is brisk because the LA dumps into the LV when
                the mitral valve finally opens. Afterload reduction shrinks the
                regurgitant fraction; a pure pressor enlarges it. Papillary-muscle
                rupture is a surgical disease. The catheter only names it. Do not
                confuse this with a PA tracing: there is no dicrotic notch, and there
                is still an a wave if the patient is in sinus.
              </WaveCard>

              <WaveCard
                id="w-ga"
                title="Large a wave — MS, stiff LV, or nowhere to kick"
                kind="largeA"
                channels={["pcwp"]}
                readouts={{ pcwp: "mean 18 · a 28 · v 16" }}
              >
                The atrium is kicking against a closed or stenotic mitral valve, or
                into a rock-hard LV. Classic mitral stenosis: large a, slow y
                (impaired LA emptying), and PCWP that overestimates LVEDP. HFpEF /
                LVH gives a large a with a faster y. Read the valve on echo before
                you treat the number as LVEDP. A pulmonary vasodilator on an MS
                wedge floods the lung.
              </WaveCard>

              <WaveCard
                id="w-cannon"
                title="Cannon a waves — atrium versus a closed valve"
                kind="cannon"
                channels={["pcwp"]}
                readouts={{ pcwp: "a 34 · v 14" }}
              >
                Intermittent or beat-to-beat giant a waves when the atrium contracts
                against a closed mitral valve — complete heart block, VT, VVI pacing
                with VA conduction. The same physics on the RA tracing is a cannon
                a into a closed tricuspid. Treat the rhythm, not the “high filling
                pressure.” The mean will jump around with the next dissociated P
                wave; do not diurese a cannon.
              </WaveCard>

              <WaveCard
                id="w-af"
                title="Atrial fibrillation — no a wave"
                kind="afib"
                channels={["pcwp"]}
                readouts={{ pcwp: "16 · v only" }}
              >
                No P wave, no a wave. What remains is an irregular v and a y
                descent. Do not label a random bump “a.” The mean is still usable
                if the balloon is truly wedged; beat-to-beat variation is expected.
                A giant v in AF is still MR. Loss of atrial kick is why the same
                LV looks worse the night they flip.
              </WaveCard>

              <WaveCard
                id="w-over"
                title="Overwedge — the balloon sees itself"
                kind="overwedge"
                channels={["pcwp"]}
                readouts={{ pcwp: "34 · damped" }}
              >
                Flat, overdamped, too high — often above PAD, which is physically
                hard to defend. The balloon is overinflated in a small branch and
                the distal port sees balloon pressure, not LA. Distal blood, if you
                can draw it, is not a clean arterial sat. Deflate fully, withdraw a
                centimeter, reinflate slowly until the tracing just becomes a/v.
                Treating a fake wedge of 34 with diuretics creates real hypovolemia.
              </WaveCard>

              <WaveCard
                id="w-paish"
                title="Never wedged — leftover PA on the PCWP channel"
                kind="stillPa"
                channels={["pcwp"]}
                readouts={{ pcwp: "32/16 · notch" }}
              >
                Dicrotic notch, systolic peak, no a/v. You floated to the PA and
                called it a wedge. Distal sat will be mixed-venous. Fluoro shows
                the balloon still in a large PA. This is how people invent
                “combined pre- and post-capillary PH” out of a PAD. Re-wedge, or
                believe the PAD as PAD and stop calling it PCWP.
              </WaveCard>

              <WaveCard
                id="w-tampw"
                title="Tamponade — y descent gone, filling equalized"
                kind="tamponade"
                channels={["pcwp"]}
                readouts={{ pcwp: "18 · y∅" }}
              >
                RA ≈ RVEDP ≈ PAD ≈ PCWP. On the atrial tracings the{" "}
                <strong className="font-semibold text-ink">y descent is
                blunted</strong> (x is often preserved) — the ventricle cannot accept
                volume in early diastole because the pericardium is already full.
                Pulsus, a vanishing pulse pressure, and a climbing CVP after cardiac
                surgery do not wait on a formal lab. Fluids are a bridge of minutes.
                Drain the pericardium. Filling the tank will not restore a y.
              </WaveCard>

              <WaveCard
                id="w-const"
                title="Constriction — deep y, square-root sign"
                kind="constrict"
                channels={["pcwp"]}
                readouts={{ pcwp: "18 · deep y" }}
              >
                Equalized filling like tamponade, opposite atrial shape. The y
                descent is <em>brisk</em> — early diastolic filling is abrupt, then
                the rigid shell stops it (dip and plateau / square-root sign).
                Kussmaul (RA that rises with inspiration) leans constriction, not
                tamponade. This is the tracing that keeps people from taking a
                needle to a calcified pericardium. Imaging and a surgeon, not a
                drain-and-see.
              </WaveCard>

              <WaveCard
                id="w-strainw"
                title="Low PCWP, tall PA — the left side is not the problem"
                kind="strain"
                channels={["pa", "pcwp"]}
                readouts={{ pa: "58/28", pcwp: "9" }}
              >
                Wedge is low or normal; PA systolic is not. The gradient lives in
                the pulmonary circuit: massive PE, Group 1 / 3 / 4 PH, hypoxic
                vasoconstriction. RA is high, PAPi is falling, the LV Impella (if
                there is one) will start to suck. Do not diurese a low wedge. Do
                not start a pulmonary vasodilator until you have confirmed the
                wedge is real and ≤15. A leftover PA called “wedge” will send
                someone home on the wrong drug.
              </WaveCard>
            </div>

            <h3 className="mt-10 text-base font-semibold text-ink">Two more ways a wedge lies</h3>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>
                <strong className="font-semibold text-ink">Not end-expiration.</strong>{" "}
                Spontaneous breathing: inspiration pulls the number down — read the
                high point (end-expiration). Positive-pressure ventilation:
                inspiration pushes the number up — read the low point
                (end-expiration). Digital means average the swing and will
                misclassify PH or invent hypovolemia on a 15 cmH₂O PEEP.
              </li>
              <li>
                <strong className="font-semibold text-ink">Resting 12, stressed 28.</strong>{" "}
                Occult HFpEF. A pretty resting wedge does not clear the left atrium.
                Supine bike past ~25 mmHg, or a 500 mL fluid challenge that jumps
                PCWP above 18 with little CO gain, is the same disease. One bolus
                is a test. The second is a treatment you did not mean to write. Do
                not start Group-1 therapy on a resting tracing and a story.
              </li>
            </ul>

            <h3 className="mt-8 text-base font-semibold text-ink">Looks like X, is actually Y</h3>
            <Table
              heads={["You see", "Could be", "What splits them"]}
              rows={[
                ["High mean wedge", "LV failure", "Preserved a/v, wet, high PAD ≈ PCWP"],
                ["High mean wedge", "Overwedge", "Damped, > PAD, sat not arterial"],
                ["High mean wedge", "Giant v averaged", "Look at the paper. v ≫ mean."],
                ["High mean wedge", "Still in PA", "Notch present, mixed-venous sat"],
                ["Giant peak on wedge", "MR v wave", "a still there, no notch, brisk y"],
                ["Giant peak on wedge", "Cannon a", "Tracks the P wave, not systole"],
                ["Equalized diastolic", "Tamponade", "y blunted, pulsus, post-op / bleed"],
                ["Equalized diastolic", "Constriction", "Deep y, Kussmaul, pericardial knock / Ca²⁺"],
                ["Low wedge", "Hypovolemia", "RA also low, dry exam"],
                ["Low wedge", "PE / RV failure", "RA high, tall PA, PAPi < ~1"],
                ["Low wedge", "Venous air embolus", "Same as PE — plus a line/CRRT hiss and crashing EtCO₂"],
                ["Low wedge", "Transducer on the floor", "Every chamber low, MAP fine"],
              ]}
            />
          </Section>

          <Section id="wedge" title="Confirm every surprising wedge">
            <p>A real wedge has three votes. Need two of three if the number is going to change therapy:</p>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>
                <strong className="font-semibold text-ink">Waveform</strong> — a/v morphology,
                not a damped flat line and not a leftover PA tracing.
              </li>
              <li>
                <strong className="font-semibold text-ink">Saturations</strong> — blood from
                the distal port should look arterial (typically 95% or higher). A mixed-venous
                sat means you are still in the PA.
              </li>
              <li>
                <strong className="font-semibold text-ink">Fluoro / CXR</strong> — balloon in
                a distal PA, not overinflated into a tiny branch (overwedge) and not
                still in the main PA.
              </li>
            </ul>
            <p className="mt-4">
              Overwedge: the balloon sees itself. The number is too high, often above
              PAD, and the tracing is damped. Deflate, withdraw a centimeter, reinflate
              gently. Treating a fake wedge of 34 with diuretics creates real
              hypovolemia.
            </p>
          </Section>

          <Section id="co" title="Cardiac output: thermodilution vs Fick">
            <p>
              <strong className="font-semibold text-ink">Thermodilution</strong> injects
              cold (or room-temp) indicator through the RA port and reads the PA
              thermistor. Average three decent curves. It fails when the indicator
              recirculates or never mixes —{" "}
              <strong className="font-semibold text-ink">severe TR wrecks TD</strong>, as
              do shunts, very low flow, and an injection in the wrong port.
            </p>
            <p className="mt-4">
              <strong className="font-semibold text-ink">Fick</strong> is VO₂ / (CaO₂ −
              CvO₂). Use a measured VO₂ when you can; assumed VO₂ is a guess. In a
              left-to-right shunt, TD over-reads pulmonary flow (Qp). Know which
              cardiac output you are quoting.
            </p>
            <p className="mt-4">
              This lab recomputes the derived set on every tick:
            </p>
            <ul className="mt-3 list-disc space-y-2 pl-5 font-mono text-sm text-ink">
              <li>SVR = (MAP − RA) / CO × 80</li>
              <li>CI = CO / 2.0 (BSA assumed 2.0 m²)</li>
              <li>CPO = MAP × CO / 451</li>
              <li>PAPi = (PAsys − PAdias) / RA</li>
              <li>PVR = (mPAP − PCWP) / CO &nbsp;← Wood units</li>
            </ul>
          </Section>

          <Section id="shock" title="Four shock profiles">
            <p>
              Name the column before you pick a drip. Filling pressures, flow, and SVR
              do most of the work; the waveform tells you when the column is a lie.
            </p>
            <Table
              heads={["", "RA / PCWP", "CO", "SVR", "First lever"]}
              rows={[
                ["Hypovolemic", "Both low", "Low", "High", "Fill (and blood)"],
                ["Cardiogenic", "PCWP high", "Low", "High", "Inotrope / unload"],
                ["Distributive", "Normal-low", "High", "Low", "Pressor + source"],
                ["Obstructive", "RA high, PCWP low*", "Low", "High", "Relieve the obstruction"],
              ]}
            />
            <p className="mt-3 text-sm">
              *Tamponade equalizes RA and PCWP — it is obstructive with a different
              tracing. Massive PE keeps the wedge low.
            </p>
          </Section>

          <Section id="forrester" title="Forrester: cold-wet vs warm-dry">
            <p>
              Forrester plotted CI against PCWP after infarct. The bedside version:
            </p>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>
                <strong className="font-semibold text-ink">Warm-dry</strong> — CI adequate,
                wedge low. Leave them alone, or they are empty.
              </li>
              <li>
                <strong className="font-semibold text-ink">Warm-wet</strong> — CI adequate,
                wedge high. Diurese / vasodilate.
              </li>
              <li>
                <strong className="font-semibold text-ink">Cold-dry</strong> — CI low, wedge
                low. Fill carefully, then inotrope. RV infarct lives here.
              </li>
              <li>
                <strong className="font-semibold text-ink">Cold-wet</strong> — CI low, wedge
                high. The classic cardiogenic box. Unload. Do not give a liter for the
                kidneys.
              </li>
            </ul>
          </Section>

          <Section id="cpo" title="CPO and PAPi">
            <p>
              Two dimensionless-feeling numbers that are not dimensionless, and that
              decide devices.
            </p>
            <p className="mt-4">
              <strong className="font-semibold text-ink">Cardiac power output</strong>{" "}
              (Fincke, SHOCK trial): CPO = MAP × CO / 451, in watts. A left ventricle
              that cannot deliver <strong className="font-semibold text-ink">0.6 W</strong>{" "}
              is in trouble. CPO is also low in empty hypovolemia — it is a product,
              not a diagnosis. Read it with the wedge.
            </p>
            <p className="mt-4">
              <strong className="font-semibold text-ink">PA pulse-pressure index</strong>{" "}
              (Korabathina): PAPi = (PAsys − PAdias) / RA. The RV that cannot generate
              a pulse pressure over a high RA has a PAPi below 1.0. That is the
              number people use when they talk about RV MCS.
            </p>
            <p className="mt-4">
              Both down at once is biventricular crash. Stacking drips is not a plan.
            </p>
          </Section>

          <Section id="ph" title="PH classification (ESC/ERS 2022)">
            <p>
              Pulmonary hypertension is mPAP above 20 mmHg. The wedge and the PVR decide
              the compartment:
            </p>
            <Table
              heads={["", "PCWP", "PVR", "What it is"]}
              rows={[
                ["Pre-capillary", "≤15", ">2 WU", "Group 1 / 3 / 4 pattern"],
                ["Isolated post-cap (Ipc)", ">15", "≤2 WU", "Left heart — diurese"],
                ["Combined (Cpc-PH)", ">15", ">2 WU", "Left heart plus a pre-cap component"],
              ]}
            />
            <p className="mt-4">
              Confirm the wedge before you classify. A pulmonary vasodilator on a high
              LA pressure can flood the lung. Diurese Cpc-PH first; the residual PVR
              is the pre-capillary piece.
            </p>
          </Section>

          <Section id="vwaves" title="Giant v waves and acute MR">
            <p>
              The digital mean PCWP averages away the story. A v wave to 40–50 mmHg
              after an infarct is acute MR (or, less often, a stiff LA) until echo
              disagrees. Afterload reduction shrinks the regurgitant fraction; a pure
              pressor enlarges it. Papillary-muscle rupture is a surgical disease —
              the catheter only names it.
            </p>
          </Section>

          <Section id="tamp" title="Tamponade equalization">
            <p>
              RA = RVEDP = PAD = PCWP is an equalized diastolic plateau. On the RA
              tracing the <strong className="font-semibold text-ink">y descent is
              blunted</strong> (x is often preserved). Pulsus, a vanishing pulse
              pressure, and a climbing CVP after cardiac surgery do not wait on a
              formal lab. Fluids are a bridge of minutes. Drain the pericardium.
            </p>
          </Section>

          <Section id="exercise" title="Exercise RHC and the fluid challenge">
            <p>
              A resting PCWP of 12 does not clear the left atrium. Occult HFpEF is
              diagnosed when the wedge rises on stress:
            </p>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>
                <strong className="font-semibold text-ink">Supine bike</strong> — PCWP
                rising past ~25 mmHg is the usual teaching cutoff.
              </li>
              <li>
                <strong className="font-semibold text-ink">500 mL fluid challenge</strong>{" "}
                — when the patient cannot pedal. PCWP jumping above 18 with little CO
                gain is the same disease. One bolus is a test; the second is a
                treatment you did not mean to write.
              </li>
            </ul>
            <p className="mt-4">
              Do not start Group-1 therapy on a pretty resting tracing and a story.
            </p>
          </Section>

          <Section id="shunt" title="O₂ sat run">
            <p>
              Sample SVC, IVC, RA, RV, and PA. A step-up of about ≥7% from the cavae
              into the RA is the classic atrial-level left-to-right screen (ASD,
              anomalous pulmonary return). A PA sat in the mid-80s without fever is
              not “great cardiac output” — it is arterial blood arriving early.
              Thermodilution then quotes Qp, not systemic CO.
            </p>
          </Section>

          <Section id="highout" title="High-output failure">
            <p>
              High CO, low SVR, <em>high</em> filling pressures: the heart is
              overworking into a low-resistance circuit. Drivers to name out loud —
              ESLD, large AV fistula, thyrotoxicosis, beriberi, severe anemia,
              sepsis-overlap. Stop the fluids. Echo is hyperdynamic, not empty. An
              inotrope on a 9 L heart is not a plan.
            </p>
          </Section>

          <Section id="mcs" title="When to escalate MCS">
            <p>Think about a device when:</p>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>CPO stays below 0.6 W after you have unloaded and inotroped.</li>
              <li>PAPi stays below 1.0 and the RA is climbing (RV MCS / biventricular plan).</li>
              <li>Lactate and urine are still going the wrong way on two drips.</li>
              <li>You are about to add a third pressor to a wet, cold patient.</li>
            </ul>
            <p className="mt-4">
              The catheter does not pick Impella versus VA-ECMO versus a surgical
              pump. It tells you which ventricle has left the building.
            </p>
          </Section>

          <Section id="air" title="Venous air embolism">
            <p>
              Venous air looks like massive PE on the catheter — high RA, RV strain,
              low PCWP, falling CO — and the wrong reflex is thrombolysis. The history
              is a <em>hole to room air</em>.
            </p>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>
                <strong className="font-semibold text-ink">CVL insertion or removal</strong> —
                sitting, hypovolemic, open hub, inspiration. Classic mill-wheel murmur.
              </li>
              <li>
                <strong className="font-semibold text-ink">CRRT / dialysis disconnect</strong> —
                return limb hissed, then shock. The circuit is a central vein.
              </li>
            </ul>
            <p className="mt-4">
              The giveaway versus clot is speed plus context: EtCO₂ falls off a cliff,
              SpO₂ follows, echo shows <em>air in the RV</em> not thrombus in the PA.
            </p>
            <ol className="mt-3 list-decimal space-y-2 pl-5">
              <li>Stop further air — clamp the hub, stop CRRT, occlude the site.</li>
              <li>
                Durant maneuver: <strong className="font-semibold text-ink">left-lateral
                Trendelenburg</strong> so the bubble floats to the RV apex, off the outflow
                tract.
              </li>
              <li>100% oxygen — nitrogen washout shrinks the lock.</li>
              <li>Aspirate from an RA lumen if you have one. Pressors for the MAP.</li>
              <li>Do not lyse. Gas is not thrombus.</li>
            </ol>
          </Section>

          <Section id="lab" title="How to work a case in this lab">
            <p>Same order every time — it is the order that keeps people alive at 03:00.</p>
            <ol className="mt-3 list-decimal space-y-2 pl-5">
              <li>Look at the patient: warm or cold, wet or dry, urine, lactate.</li>
              <li>
                Look at the tracing: RA a/x/v/y, PA notch, wedge morphology. Confirm
                any number that would change the drug.
              </li>
              <li>
                Name the profile in one sentence (empty, cold-wet, vasoplegic,
                obstructive, pre-cap, artifact…).
              </li>
              <li>Do the matching move. Harmful clicks treat the wrong chamber.</li>
              <li>
                Untreated tamponade, massive PE, venous air, or a crashed CPO/PAPi will keep
                dropping MAP and climbing lactate until you fix the cause.
              </li>
            </ol>
            <p className="mt-4">
              Guided mode forces three decisions. Free play is the same physiology
              without the multiple choice. The debrief is the attending in the
              doorway.
            </p>
          </Section>
        </article>

        <aside className="mt-14 border-t border-rule pt-6 text-sm leading-relaxed text-subtle">
          <p className="font-semibold text-ink-muted">Sources used for this page</p>
          <p className="mt-2">
            Swan HJ, Ganz W, Forrester J, et al. Catheterization of the heart in man
            with use of a flow-directed balloon-tipped catheter. NEJM 1970. Forrester
            JS et al. Medical therapy of acute myocardial infarction by application of
            hemodynamic subsets. NEJM 1976. Humbert M et al. 2022 ESC/ERS Guidelines
            for the diagnosis and treatment of pulmonary hypertension. Eur Heart J /
            Eur Respir J 2022 (pre-cap PCWP ≤15 and PVR above 2 WU; Ipc vs Cpc). Fincke
            R et al. Cardiac power is the strongest hemodynamic correlate of mortality
            in cardiogenic shock (SHOCK trial). JACC 2004 (CPO 0.6 W). Korabathina R
            et al. The pulmonary artery pulsatility index identifies severe
            right-ventricular failure. Catheter Cardiovasc Interv 2012 (PAPi ~1.0).
            Classic PAC waveform teaching: a/c/x/v/y timing versus the ECG; giant v
            waves in acute MR; overwedge versus residual PA; tamponade (blunted y)
            versus constriction (brisk y / square-root sign); end-expiration reading
            on spontaneous versus positive-pressure breaths.
          </p>
        </aside>

        <div className="mt-10 flex flex-wrap gap-3">
          <Link to="/rhc/$caseId" params={{ caseId: "rhc-01" }}>
            <Button>Start with intro case</Button>
          </Link>
          <Link to="/rhc">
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
              <th key={h || "stub"} className="px-3 py-2.5 font-semibold text-primary-800">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => (
            <tr key={`${row[0]}-${idx}`} className="border-b border-rule">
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
