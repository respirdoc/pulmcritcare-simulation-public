import type { ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { ScrollStrip } from "@/components/ScrollStrip";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/principles")({ component: Principles });

const TOC = [
  ["jobs", "VV, VA, and hybrids"],
  ["console", "The Cardiohelp screen"],
  ["knobs", "What each control does"],
  ["o2", "Oxygenation and CO₂"],
  ["recirc", "Recirculation"],
  ["drain", "Drainage, chatter, Pven"],
  ["membrane", "Membrane and ΔP"],
  ["air", "Air and pump failure"],
  ["va", "VA problems"],
  ["avalon", "Avalon dual-lumen"],
  ["hybrid", "Hoffman clamp / hybrids"],
  ["blood", "Hemolysis, bleeding, demand"],
  ["wean", "Weaning"],
  ["lab", "How to run a case here"],
] as const;

function Principles() {
  return (
    <AppShell>
      <main className="mx-auto max-w-3xl px-4 pb-20 pt-10">
        <p className="text-sm font-medium uppercase tracking-wide text-primary-700">Bedside primer</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          Principles of ECMO
        </h1>
        <p className="mt-4 text-base leading-relaxed text-ink-muted">
          Everything you need to finish the lab cases: how VV and VA actually work, what a
          Cardiohelp / HLS set shows, how to titrate the knobs, and how to recognize
          recirculation, North–South, membrane failure, and a stolen hybrid limb — from the
          pattern, not from a number the pump does not calculate.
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
          <Section id="jobs" title="Two jobs, two circuits">
            <p>
              <strong className="font-semibold text-ink">VV ECMO</strong> replaces the lung. Blood
              leaves a vein, crosses the membrane, and returns to a vein. The native heart still
              provides all cardiac output. You are buying gas exchange while the lungs rest.
            </p>
            <p className="mt-4">
              <strong className="font-semibold text-ink">VA ECMO</strong> replaces the heart — and
              usually the lung with it. Blood is drained from a vein and returned to an artery, so
              the pump contributes to MAP and systemic flow. That is why VA creates problems VV
              does not: North–South (differential hypoxia), LV distension, and limb ischemia
              distal to a femoral arterial cannula.
            </p>
            <p className="mt-4">
              ELSO names the circuit <em>drainage then return</em>. Common adult setups:
            </p>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>
                <strong className="font-semibold text-ink">VV fem–IJ</strong> — femoral drainage,
                right internal jugular return (or the reverse). Two single-lumen cannulas.
              </li>
              <li>
                <strong className="font-semibold text-ink">VV Avalon (DLC)</strong> — one right-IJ
                shaft: drains SVC and IVC, returns a jet aimed at the tricuspid valve.
              </li>
              <li>
                <strong className="font-semibold text-ink">VA fem–fem</strong> — femoral vein drain,
                femoral artery return. Retrograde aortic flow meets native LV ejection.
              </li>
              <li>
                <strong className="font-semibold text-ink">V-AV</strong> — one venous drain, two
                returns (artery + vein). Used when VA is already in and the recovering heart plus
                bad lungs produce a blue upper body.
              </li>
              <li>
                <strong className="font-semibold text-ink">V-VA</strong> — VV that adds an arterial
                limb when the right (or both) ventricles fail. Not the same as{" "}
                <em>VV-A</em> (an extra venous drain on VA).
              </li>
            </ul>
            <p className="mt-4">
              On every hybrid the pump sets <em>total</em> flow. A Hoffman / gate clamp on the
              offshoot sets the split. The console has no “percent to the artery” menu.
            </p>
          </Section>

          <Section id="console" title="What the Cardiohelp actually shows">
            <p>
              This lab is modeled on Getinge’s Cardiohelp with an HLS Set Advanced — the compact
              centrifugal console used in most of these cases. The 5.7″ screen and the HLS module
              give you speed, measured flow, three pressures, a calculated ΔP, venous optical
              sats, and temperatures. They do <em>not</em> print recirculation percent, Qeff, or a
              diagnosis.
            </p>
            <p className="mt-4">
              HLS 5.0 is rated about 0.5–5 L/min; HLS 7.0 about 0.5–7 L/min. A rotary knob sets{" "}
              <strong className="font-semibold text-ink">RPM (speed)</strong>. Flow is what the
              head achieves against venous return and resistance. If you spin and flow does not
              rise, you are drainage-limited — not under-pumped.
            </p>
            <Table
              heads={["Readout", "What it is", "How you use it"]}
              rows={[
                ["RPM", "Pump speed you set", "The only speed control. Not flow."],
                ["Flow (Q)", "Ultrasonic measured L/min", "Escalate a drop > ~0.5 L at the same RPM."],
                ["Pven", "Drainage-line pressure", "Modestly negative is normal. Very negative = suction / empty well."],
                ["Pint", "Pre-oxygenator (internal) pressure", "Rises with flow, afterload, or a clogging membrane."],
                ["Part", "Post-oxygenator pressure", "Return-side pressure. Track with Pint."],
                ["ΔP", "Pint − Part (calculated)", "A climbing ΔP with falling flow is a membrane problem."],
                ["Pre-oxy SvO₂ / Hb", "Optical venous probe on the HLS", "High SvO₂ + low patient sat is recirculation until proven otherwise."],
                ["Tven / Tart", "Blood temperature", "Fever raises VO₂; cooling is a real lever."],
              ]}
            />
            <p className="mt-4">
              Alfred-style alarm hygiene (useful even in the lab): flow ±0.5 L from the current
              value; Pven about 20 mmHg more negative than the working number; Pint/Part about
              50 mmHg above; ΔP about 5 mmHg above the current gradient. The Cardiohelp also has
              an emergency drive (hand crank), a bubble detector, and ≥90 minutes of battery —
              know the crank before the head goes silent.
            </p>
          </Section>

          <Section id="knobs" title="What each control does">
            <dl className="space-y-5">
              <Item term="RPM">
                Raises or lowers intended flow. On VV, titrate toward roughly 50–80% of estimated
                cardiac output (often ~60% when the native lung is contributing almost nothing).
                On VA, match metabolic demand and MAP — not a vanity flow. If Pven crashes or the
                circuit chatters, ease RPM and fix preload or the cannula.
              </Item>
              <Item term="FdO₂">
                Blender oxygen to the membrane — the oxygenator’s FiO₂, not the ventilator’s. It
                sets post-membrane PO₂. Turning it to 1.0 does nothing if the blood is
                recirculating, the membrane is dead, or effective flow is a fraction of cardiac
                output.
              </Item>
              <Item term="Sweep (fresh gas flow)">
                Gas across the membrane. This is minute ventilation for the circuit: more sweep,
                lower PaCO₂. It does not raise saturation. A common start is sweep ≈ 50–100% of
                blood flow (often 2 L/min and up). Do not dump PaCO₂ in minutes — cerebral
                perfusion cares. A rising PaCO₂ with a stable sat is a sweep problem.
              </Item>
              <Item term="Ventilator / PEEP">
                Still the patient’s lungs. Ultra-protective settings (often 4–6 mL/kg, Pplat
                ≤25, PEEP around 10) rest the parenchyma. On VA, recruitment and PEEP change the
                mixing point that produces North–South. Resting the lung is not abandoning it.
              </Item>
              <Item term="Fluids / diuresis / transfusion">
                Preload fills the drainage well. A dry patient chatters. Volume overload wrecks
                the RV and the lung. Hb is a DO₂ term: most adults tolerate ≥7 g/dL; ischemia or
                a DO₂ crisis may justify a higher target.
              </Item>
              <Item term="Pressors / inotropes">
                On VA they compete with the pump. More inotrope can shove the mixing cloud
                distally (worse North–South) and load the LV. Treat the physiology, not the MAP
                in isolation.
              </Item>
              <Item term="Hoffman / gate clamp">
                Hybrid only — a manual restrictor on the offshoot, not a pump menu. Closing the
                venous return pushes flow to the artery; opening it steals arterial flow. Keep
                each limb ≥ about 1 L/min (ultrasonic flow probe on the real circuit) to avoid
                stasis.
              </Item>
            </dl>
          </Section>

          <Section id="o2" title="Oxygenation is a ratio. CO₂ is sweep.">
            <p>
              On VV, the patient’s arterial sat is a mixture of ECMO-oxygenated blood and
              whatever the native lung (and recirculation) leave behind. If the lungs add
              nothing, sat tracks <em>effective ECMO flow / cardiac output</em>. That is why
              2.8 L at FdO₂ 0.6 on a 5 L heart still looks like ARDS — the settings are simply
              too low (case: freshly cannulated).
            </p>
            <p className="mt-4">
              DO₂ also falls when Hb is low or VO₂ is high (fever, agitation, shivering). Night
              desaturation with unchanged flow is often demand, not a new cannula problem.
              Transfuse, cool, sedate — then spin.
            </p>
            <p className="mt-4">
              CO₂ clearance is almost all sweep. Pink sats and a pH of 7.15 with PaCO₂ 80 is
              not an FdO₂ failure. Raise sweep; do not exchange a working membrane.
            </p>
          </Section>

          <Section id="recirc" title="Recirculation is a pattern, not a percent">
            <p>
              Some returned blood is always re-drained on VV. Pumps and HLS modules do not
              calculate the fraction. The textbook formula
            </p>
            <p className="mt-3 font-mono text-sm text-ink">
              Recirc % = (Spre − SvO₂) / (Spost − SvO₂) × 100
            </p>
            <p className="mt-3">
              needs a true mixed-venous sat from <em>before</em> the drainage cannula — which
              you do not have on the console. Spre (pre-oxy) approaching Spost with a still-blue
              patient is the bedside equivalent of “the oxygenator is seeing its own exhaust.”
            </p>
            <p className="mt-4">Treat it as recirculation when:</p>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>
                Patient SpO₂ is low and pre-oxy SvO₂ is high (often above 80–85%).
              </li>
              <li>Raising RPM makes sats worse or unchanged — more short-circuit, not more DO₂.</li>
              <li>Post-membrane gas is fine. The membrane works; the jet is in the wrong place.</li>
            </ul>
            <p className="mt-4">
              Fix distance and direction: pull the return off the drainage jet, rotate an Avalon
              so the jet faces the tricuspid, ease RPM, add a second drainage cannula if
              anatomy will not cooperate. Do not max FdO₂ and call it treated.
            </p>
          </Section>

          <Section id="drain" title="Drainage insufficiency, chatter, and Pven">
            <p>
              The centrifugal head can only pump what the venous well provides. Chatter is the
              tubing flutter of an empty atrium or a cannula against a wall. Pven dives
              (often past −50 to −80). Flow falls at the same RPM.
            </p>
            <p className="mt-4">
              First move is usually <em>down</em> on RPM, then volume, then look for abdominal
              hypertension, kinks, or malposition. Spinning faster on a chattering circuit
              shears red cells (rising plasma-free Hb, dark urine) and still does not raise
              effective flow.
            </p>
          </Section>

          <Section id="membrane" title="When the membrane is the problem">
            <p>
              A working HLS oxygenator adds O₂ and removes CO₂ with a stable, modest ΔP. Suspect
              thrombosis or failure when ΔP climbs as flow slips, or when a{" "}
              <strong className="font-semibold text-ink">post-membrane ABG</strong> shows the
              blood leaving the oxygenator is still hypoxic / hypercapnic.
            </p>
            <p className="mt-4">
              Pre/post gases separate “patient problem” from “circuit problem.” Sweep tricks do
              not fix a clotted membrane. Plan the exchange before the gradient becomes a
              crisis. A stable ΔP with bad patient sats is usually recirculation, low flow, or
              native-lung shunt — not an oxygenator swap.
            </p>
          </Section>

          <Section id="air" title="Air in the circuit, and a silent pump">
            <p>
              Air is a clamp-and-clear emergency. On VA, clamp the <em>return</em> first so
              arterial air does not reach the brain; Trendelenburg; de-air or exchange the
              set; then find the entrainment site (loose connection, empty venous well, open
              stopcock). The Cardiohelp bubble detector is a backup, not a plan.
            </p>
            <p className="mt-4">
              If the pump head stops (console failure, power, decoupling), you have minutes.
              Hand-crank / emergency drive to keep forward flow. On VA, a stopped pump can
              allow retrograde aortic flow down the arterial cannula — clamp strategy matters
              during the switch. Practice this before night call.
            </p>
            <p className="mt-4">
              Accidental decannulation is hemorrhage plus loss of support. Hold pressure, clamp
              what is left, call for blood and a surgeon, and do not lose the airway while you
              stare at the floor. Prevention is two-person turns and secured lines.
            </p>
          </Section>

          <Section id="va" title="VA-specific failure modes">
            <h3 className="text-base font-semibold text-ink">Inadequate flow</h3>
            <p className="mt-2">
              Cardiogenic shock on 2 L of VA is still shock. Raise RPM/flow, support volume,
              and watch the LV — more afterload can hide in a “better” MAP.
            </p>
            <h3 className="mt-5 text-base font-semibold text-ink">North–South (Harlequin)</h3>
            <p className="mt-2">
              Femoral arterial return is retrograde. Recovering LV ejects poorly oxygenated
              blood into the coronaries and arch; ECMO blood supplies the lower body. Detect
              it with a <strong className="font-semibold text-ink">right-hand (or right-ear)
              sat</strong> and a right-radial ABG — not a femoral sat. Legs can be 98% while
              the brain is 80%.
            </p>
            <p className="mt-3">
              First: fix the lung (FiO₂, PEEP, recruitment, diuresis, bronchoscopy). Increasing
              VA flow to shove the mixing point up is often disappointing and loads the LV.
              If the heart is recovering but the lungs are not, convert toward V-AV (RIJ
              venous return + Hoffman clamp) rather than just spinning.
            </p>
            <h3 className="mt-5 text-base font-semibold text-ink">LV distension</h3>
            <p className="mt-2">
              VA afterload plus a closed aortic valve = a still, thrombosing LV and pulmonary
              edema. Pulse pressure shrinking is the bedside clue. Unload (inotrope, Impella /
              atrial septostomy / vent — in this lab, “LV unload”), and do not chase a high MAP
              with more pressor.
            </p>
            <h3 className="mt-5 text-base font-semibold text-ink">Limb ischemia</h3>
            <p className="mt-2">
              The femoral arterial cannula occupies the vessel. A cool, mottled foot needs a
              distal perfusion catheter now, not after the CK peaks. NIRS / Doppler if you have
              them; compare both feet every time you walk in.
            </p>
            <h3 className="mt-5 text-base font-semibold text-ink">Tamponade on VA</h3>
            <p className="mt-2">
              Equalization can be masked by circuit flow. Post-cannulation or post-arrest with
              a vanishing pulse pressure and rising CVP — think echo, not just more RPM.
            </p>
            <h3 className="mt-5 text-base font-semibold text-ink">RV failure on VV</h3>
            <p className="mt-2">
              VV does not unload the right ventricle. Hypoxic vasoconstriction, high PEEP, and
              acidosis still tax the RV. Protect it with the ventilator and vasoactives; if
              the heart is the new problem, that is the indication to add an arterial limb
              (V-VA).
            </p>
          </Section>

          <Section id="avalon" title="Avalon Elite dual-lumen cannula">
            <p>
              Getinge’s Avalon Elite is a single right-IJ, kink-protected bicaval cannula. Two
              drainage lumens pull from the <strong className="font-semibold text-ink">SVC and
              IVC</strong>; the return jet should aim at the <strong className="font-semibold text-ink">
              tricuspid valve</strong> so oxygenated blood crosses into the RV instead of
              re-entering the IVC port. Depth and rotation both matter (CFD and clinical
              series). There is no femoral pair — both lines on the diagram belong at the
              right neck.
            </p>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>
                <strong className="font-semibold text-ink">Jet off the TV</strong> (malrotation)
                looks exactly like fem–fem recirculation: high pre-oxy, low patient sat. Echo,
                then rotate; do not spin.
              </li>
              <li>
                <strong className="font-semibold text-ink">Migration after sitting</strong> —
                chatter, ugly Pven, tense abdomen (hepatic-vein / deep IVC seat), climbing
                pre-oxy. Re-measure insertion depth from the skin.
              </li>
              <li>
                <strong className="font-semibold text-ink">Over-spin</strong> — even a well-aimed
                jet recirculates and shears as flow climbs past what one shaft can separate.
                Ease RPM; a vanity sat at 4300 is how you get chatter and a rising pfHb.
              </li>
            </ul>
          </Section>

          <Section id="hybrid" title="Hybrids and the Hoffman clamp">
            <p>
              The offshoot is almost always the low-resistance path. Unclamped V-AV: most of
              the pump flow takes the venous return, arterial Q collapses, MAP falls — “the Y
              stole the artery.” Unclamped V-VA after conversion: the new arterial limb is
              high resistance, so it under-fills until you restrict the venous side.
            </p>
            <p className="mt-4">
              Clamp the venous return enough that Qart supports MAP and Qven still oxygenates
              the upper body. Alfred and similar programs keep{" "}
              <strong className="font-semibold text-ink">≥1 L/min in each limb</strong> (often
              watched with a clamp-side flow probe). Over-clamp the venous limb and you
              recreate Harlequin plus stasis in that cannula. The lab’s slider is that clamp:
              open % is venous-return share, not pump speed.
            </p>
          </Section>

          <Section id="blood" title="Hemolysis, bleeding, infection, demand">
            <ul className="list-disc space-y-2 pl-5">
              <li>
                <strong className="font-semibold text-ink">Hemolysis</strong> — rising plasma-free
                Hb, dark urine, falling Hb. Cause is shear: suction, kink, thrombosis, or
                ridiculous RPM. Fix the circuit; the number is a symptom.
              </li>
              <li>
                <strong className="font-semibold text-ink">Bleeding / high ACT</strong> — hold or
                drop anticoagulation, local control, products. Short periods of lower AC at
                higher flow are sometimes safer than a dripping cannula site. ECMO is not a
                reason to ignore a surgical bleeder.
              </li>
              <li>
                <strong className="font-semibold text-ink">Sepsis</strong> — the circuit does not
                treat infection. Fever and vasodilation raise demand; you may need more flow
                and a real source-control plan.
              </li>
            </ul>
          </Section>

          <Section id="wean" title="When to come off">
            <p>
              VV wean readiness is a lung that can do the job: improving compliance and CXR,
              tolerable gases on modest vent settings, hemodynamics that do not require the
              circuit as a crutch. A wean trial turns sweep down (often to zero) while blood
              flow continues so the membrane does not clot, then you watch sats and CO₂. Have
              a recannulation plan. Do not declare victory on one blood gas.
            </p>
          </Section>

          <Section id="lab" title="How to work a case in this lab">
            <p>Same order every time — it is the order that keeps people alive at 03:00.</p>
            <ol className="mt-3 list-decimal space-y-2 pl-5">
              <li>Look at the patient: sat (right hand on VA), MAP, pulse pressure, the foot, the urine.</li>
              <li>
                Look at the console: flow vs RPM, Pven, ΔP, pre-oxy SvO₂. Compare pre-oxy to
                patient sat before you touch FdO₂.
              </li>
              <li>Name the problem in one sentence (settings too low, recirc, sweep, suction, membrane, North–South, steal…).</li>
              <li>Do the matching move. Harmful clicks are the ones that treat the wrong organ.</li>
              <li>
                If you neglect hypoxemia, shock, or a dead circuit, the patient will declare —
                pre-arrest, then a code. ROSC needs the cause fixed plus perfusion.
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
            Getinge Cardiohelp System and HLS Set Advanced product literature (integrated Pven /
            Pint / Part, calculated ΔP, optical venous sat/Hb, HLS 5.0/7.0 flow bands, emergency
            drive, battery). Getinge Avalon Elite bicaval DLC (RIJ, SVC+IVC drain, RA/TV jet).
            ELSO configuration naming. Alfred ICU ECMO guidelines (differential hypoxia, Hoffman
            clamp, ≥1 L/min per limb, Cardiohelp alarm hygiene). Tonna et al. ASAIO 2021 VV
            management; Patel et al. JTD 2019 bedside VV troubleshooting (recirculation formula
            and why the console cannot apply it); IBCC / ELSO Red Book ranges for flow (~50–80%
            of CO) and sweep initiation.
          </p>
        </aside>

        <div className="mt-10 flex flex-wrap gap-3">
          <Link to="/ecmo/intro">
            <Button>Open the ECMO lab</Button>
          </Link>
          <Link to="/ecmo">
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

function Item({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div>
      <dt className="font-semibold text-ink">{term}</dt>
      <dd className="mt-1">{children}</dd>
    </div>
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
          {rows.map((row) => (
            <tr key={row[0]} className="border-b border-rule">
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
