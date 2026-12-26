import type { ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { ScrollStrip } from "@/components/ScrollStrip";
import { WaveCard } from "@/components/vent/WaveCard";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/vent/principles")({ component: Principles });

const TOC = [
  ["why", "Why we ventilate"],
  ["breath", "Anatomy of a breath"],
  ["modes", "Modes"],
  ["pressures", "Airway pressures"],
  ["scalars", "Scalars"],
  ["loops", "Loops"],
  ["asynchrony", "Asynchrony"],
  ["autopeep", "Auto-PEEP"],
  ["leak", "Leaks"],
  ["dope", "DOPE"],
  ["ards", "Lung protection"],
  ["obstruct", "Obstructive disease"],
  ["acs", "Abdomen / ACS"],
  ["rv", "The right ventricle"],
  ["halo", "Malignant hyperthermia"],
  ["lab", "How to run a case here"],
] as const;

function Principles() {
  return (
    <AppShell lab="vent">
      <main className="mx-auto max-w-3xl px-4 pb-20 pt-10">
        <p className="text-sm font-medium uppercase tracking-wide text-primary-700">Bedside primer</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          Principles of mechanical ventilation
        </h1>
        <p className="mt-4 text-base leading-relaxed text-ink-muted">
          Everything you need to finish the lab cases: how a breath is built, what each mode
          actually promises, how to split PIP from Pplat, how to read scalars and loops, and
          how asynchrony, auto-PEEP, leaks, tension physiology, and abdominal compartment
          syndrome look on the screen — from the pattern, not from a number the vent does
          not calculate.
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
          <Section id="why" title="A machine that buys time">
            <p>
              Mechanical ventilation <strong className="font-semibold text-ink">supports or
              replaces</strong> spontaneous breathing. It is not a diagnosis and it is not a
              cure. It buys gas exchange, rest, and a protected airway while you treat the
              pneumonia, the shock, the overdose, the belly, the bleed.
            </p>
            <Table
              heads={["Job", "What you actually manipulate"]}
              rows={[
                ["Oxygenation", "FiO₂ and mean airway pressure (mostly PEEP / recruitment)"],
                ["Ventilation (CO₂)", "Minute ventilation (VT × RR) minus dead space"],
                ["Unload work", "Rest the diaphragm in shock, asthma, or fatigue"],
                ["Airway", "A tube when they cannot protect themselves"],
                ["Lung protection", "Avoid VILI: volutrauma, barotrauma, atelectrauma, biotrauma"],
              ]}
            />
            <p className="mt-4">
              Indications cluster: hypoxemic failure, hypercapnic failure / fatigue, airway
              protection, anticipated course (shock, OR, procedure), and impending arrest. Do
              not wait for a perfect ABG to intubate someone who is dying.
            </p>
          </Section>

          <Section id="breath" title="Four parts of every mechanical breath">
            <p>
              Brand names differ. Physiology does not. Every breath on every ventilator has
              four phases. If you can name which one is broken, you can fix asynchrony
              without memorizing a menu tree.
            </p>
            <ol className="mt-3 list-decimal space-y-2 pl-5">
              <li>
                <strong className="font-semibold text-ink">Trigger</strong> — what starts the
                breath: time (mandatory) or patient effort (pressure or flow trigger).
                Too sensitive → auto-trigger. Too insensitive or auto-PEEP → missed efforts.
              </li>
              <li>
                <strong className="font-semibold text-ink">Target / limit</strong> — what the
                machine is trying to deliver: a volume (VC) or a pressure (PC or PS/CPAP).
                This is the “control variable.”
              </li>
              <li>
                <strong className="font-semibold text-ink">Cycle</strong> — what ends
                inspiration: time (VC and PC, from the set Ti) or flow decay (PS/CPAP). Cycle too
                early → double-trigger. Cycle too late → delayed cycling, stacking.
              </li>
              <li>
                <strong className="font-semibold text-ink">Baseline</strong> — PEEP/CPAP, the
                pressure the lung sits on between breaths. Auto-PEEP is extra baseline the
                machine did not set.
              </li>
            </ol>
            <p className="mt-4">
              The equation of motion is the whole subject in one line:
            </p>
            <p className="mt-2 font-mono text-sm text-ink">
              Paw = (Flow × Resistance) + (Volume / Compliance) + PEEP<sub>total</sub>
            </p>
            <p className="mt-2">
              PIP contains resistance and compliance. Pplat (no flow) is compliance only.
              That split is the most useful two seconds you will spend at the bedside.
            </p>
          </Section>

          <Section id="modes" title="Modes — what is set, what is free">
            <p>
              A mode is a contract: the machine guarantees one variable and lets the lung
              decide the others. Pick the contract that matches the problem, then titrate
              the numbers.
            </p>
            <Table
              heads={["Mode", "You set", "Lung decides", "Flow shape"]}
              rows={[
                ["VC", "VT, RR, Ti, PEEP, O₂, flow trigger", "Paw (PIP/Pplat). Flow follows VT and Ti", "Near-square inspiratory flow"],
                ["PC", "PC above PEEP, Ti, RR, PEEP, O₂, flow trigger", "VT (varies with Crs)", "Decelerating flow, square Paw"],
                ["PS/CPAP", "PS above PEEP, PEEP, O₂, flow trigger", "VT and rate", "Decelerating, patient-cycled"],
              ]}
            />
            <h3 className="mt-6 text-base font-semibold text-ink">When each is useful</h3>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>
                <strong className="font-semibold text-ink">VC</strong> — reliable minute
                ventilation; you know the VT. Watch pressures. Flow is set by VT and Ti, so a
                long Ti leaves a hungry patient flow-starved.
              </li>
              <li>
                <strong className="font-semibold text-ink">PC</strong> — variable flow meets
                demand; you cap alveolar pressure. VT will fall if the lung stiffens (ARDS,
                abdomen, PTX) — that is a feature if you notice it.
              </li>
              <li>
                <strong className="font-semibold text-ink">PS/CPAP</strong> — weaning and comfort.
                No backup rate unless you add one. Apnea is possible. Delayed cycling is
                common with leaks.
              </li>
            </ul>
            <p className="mt-4">
              A Servo-U also offers PRVC, volume support, SIMV with pressure support, Bi-Vent,
              and Automode. This lab uses VC, PC, and PS/CPAP — the three you need for these
              cases. PRVC still targets a tidal volume with a pressure the machine adjusts.
              It can hide a dying compliance until the volume collapses.
            </p>
            <WaveCard title="Normal volume control" kind="vc_normal" />
            <WaveCard title="Normal pressure control" kind="pc_normal" />
            <WaveCard title="Pressure support" kind="psv_normal" />
          </Section>

          <Section id="pressures" title="Airway pressures you must be able to name">
            <Table
              heads={["Number", "What it is", "What you do with it"]}
              rows={[
                ["PIP / Ppeak", "Highest Paw during inspiration", "Alarm. Split with a hold before you treat it."],
                ["Pplat", "Paw during inspiratory pause (no flow)", "Alveolar / chest-wall pressure. Keep ≤ 30 cm H₂O."],
                ["PEEP", "Set baseline", "Oxygenation, FRC, trigger against auto-PEEP"],
                ["Auto-PEEP", "Total PEEP − set PEEP on expiratory hold", "Trapping. Time to empty, bronchodilate."],
                ["Driving pressure ΔP", "Pplat − total PEEP", "Tidal overdistension. Aim < 15 in ARDS."],
                ["Mean Paw", "Average pressure across the cycle", "Oxygenation (with FiO₂)"],
              ]}
            />
            <h3 className="mt-6 text-base font-semibold text-ink">The hold manoeuvres</h3>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>
                <strong className="font-semibold text-ink">Inspiratory hold</strong> — 0.5–2 s,
                no flow. Paw falls from PIP to Pplat. Gap = resistive pressure (tube, mucus,
                bronchospasm). Pplat itself = VT / Crs + PEEP.
              </li>
              <li>
                <strong className="font-semibold text-ink">Expiratory hold</strong> — airway
                occluded at end-expiration. Paw rises from set PEEP to total PEEP. The
                difference is auto-PEEP.
              </li>
            </ul>
            <p className="mt-4">
              Predicted body weight (PBW) from height/sex, not obesity weight. Male: 50 +
              2.3 × (inches − 60). Female: 45.5 + 2.3 × (inches − 60). Start VT ≈ 6 mL/kg
              PBW in anyone with ARDS risk.
            </p>
          </Section>

          <Section id="scalars" title="How to read the three scalars">
            <p>
              Pressure, flow, and volume against time. This is the ECG of the lung. Walk
              them in the same order every time:
            </p>
            <ol className="mt-3 list-decimal space-y-2 pl-5">
              <li>Baseline — is PEEP where you set it? Is expiratory flow back to zero?</li>
              <li>Trigger — time or patient? Extra breaths? Missed blips?</li>
              <li>Inspiration — square vs decelerating flow? Scooped Paw? Overshoot?</li>
              <li>Cycle — did inspiration end when the patient did?</li>
              <li>Expiration — slow (obstruction)? Truncated (stacking)? Oscillating (heart / water)?</li>
            </ol>

            <h3 className="mt-6 text-base font-semibold text-ink">High resistance</h3>
            <p className="mt-2">
              PIP much higher than Pplat. Expiratory flow is slow and scooped. Think ETT
              obstruction, secretions, kink, bronchospasm. Suction and bronchodilate before
              you amputate VT.
            </p>
            <WaveCard title="High airway resistance" kind="high_raw" />

            <h3 className="mt-6 text-base font-semibold text-ink">Low compliance</h3>
            <p className="mt-2">
              PIP and Pplat both high. The lung or the chest wall is stiff: ARDS, edema,
              mainstem, pneumothorax, abdominal compartment, obesity, chest-wall burns.
              The hold tells you it is not the tube.
            </p>
            <WaveCard title="Low compliance" kind="low_crs" />

            <h3 className="mt-6 text-base font-semibold text-ink">Flow starvation</h3>
            <p className="mt-2">
              Concave / scooped inspiratory Paw on VC. The patient is inhaling harder than
              the set flow. Raise flow or switch to a pressure mode. Paralysis without
              fixing flow is how you get awareness plus injury.
            </p>
            <WaveCard title="Flow starvation" kind="flow_starve" />
          </Section>

          <Section id="loops" title="Pressure–volume and flow–volume loops">
            <p>
              Loops are the same data in a different plane. Use them when the scalar has
              already made you suspicious.
            </p>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>
                <strong className="font-semibold text-ink">P–V loop</strong> — volume on x,
                pressure on y. Slope ≈ compliance. A beak at end-inspiration is
                overdistension: you are putting volume into a stiff lung. A wide hysteresis
                can mean recruitment or just airway resistance.
              </li>
              <li>
                <strong className="font-semibold text-ink">F–V loop</strong> — volume on x,
                flow on y. Inspiratory limb up, expiratory limb down. A scooped expiratory
                limb is obstruction. A loop that does not close is a leak.
              </li>
            </ul>
            <WaveCard title="Overdistension (beaking)" kind="beaking" loops />
            <WaveCard title="Leak — open F–V loop" kind="leak" loops />
          </Section>

          <Section id="asynchrony" title="Patient–ventilator asynchrony">
            <p>
              Asynchrony is a mismatch at trigger, flow, or cycle. It is associated with
              longer ventilation, diaphragm injury, and in ARDS with occult volutrauma.
              Diagnose it on the scalars. Treat the phase that is broken.
            </p>

            <h3 className="mt-6 text-base font-semibold text-ink">Ineffective (missed) triggering</h3>
            <p className="mt-2">
              Small negative deflections in Paw or flow during expiration that do not start
              a breath. The usual tax is auto-PEEP: the patient must first decompress
              trapped gas to reach the trigger threshold. Fix trapping, then apply PEEP
              toward measured auto-PEEP so the effort can land. Do not just make the
              trigger hair-trigger on a stacking COPD patient.
            </p>
            <WaveCard title="Ineffective efforts" kind="missed_trigger" />

            <h3 className="mt-6 text-base font-semibold text-ink">Auto-triggering</h3>
            <p className="mt-2">
              Extra breaths without a real effort. The liar is usually water in the circuit,
              a leak that depressurizes the trigger, or cardiogenic oscillations (big stroke
              volume, low drive, sensitive flow trigger — classic after cardiac surgery).
              Clue: deeply sedated, total rate far above set, oscillations on expiratory
              flow. Empty the water, desensitize, fix the leak. Do not paralyze a pulse.
            </p>
            <WaveCard title="Auto-triggering" kind="auto_trigger" />
            <WaveCard title="Cardiogenic oscillations" kind="cardiogenic" />

            <h3 className="mt-6 text-base font-semibold text-ink">Double triggering</h3>
            <p className="mt-2">
              The patient’s neural inspiration outlasts the mechanical Ti. The vent cycles
              off, the effort is still there, and a second breath stacks. You see a second
              flow pulse with no full expiration. Each stack is roughly a double VT.
              Lengthen Ti, give a bit more VT if it is too small, switch to PC, or deepen
              sedation if the lung is at risk.
            </p>
            <WaveCard title="Double triggering" kind="double_trigger" />

            <h3 className="mt-6 text-base font-semibold text-ink">Reverse triggering</h3>
            <p className="mt-2">
              The opposite story: a <em>mandatory</em> breath entrains a patient effort that
              was not the trigger. Effort starts during or just after inflation, often 1:1
              with the machine, and may double-cycle. It is a reason “passive” ARDS
              patients still get VILI. Lengthening Ti does not fix this the way it fixes
              ordinary double-trigger. Confirm on the scalar, then sedation ± neuromuscular
              blockade if driving pressure is already high.
            </p>
            <WaveCard title="Reverse triggering" kind="reverse_trigger" />
          </Section>

          <Section id="autopeep" title="Auto-PEEP and dynamic hyperinflation">
            <p>
              Auto-PEEP (intrinsic PEEP) is alveolar pressure still above set PEEP when the
              next breath starts. The flow scalar never returns to zero. An expiratory hold
              quantifies it.
            </p>
            <WaveCard title="Auto-PEEP — flow never returns to zero" kind="autopeep" />
            <p className="mt-4">
              Causes: obstruction (asthma, COPD, secretions), a rate that does not leave
              enough Te, a long Ti, a small ETT, delayed cycling. Consequences: missed
              triggers, stacked VT, barotrauma, and <strong className="font-semibold text-ink">obstructive
              shock</strong> — high intrathoracic pressure, no venous return, falling MAP,
              rising CVP, PEA if you keep bagging.
            </p>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>Lower the rate. Shorten Ti. Bronchodilate. Suction.</li>
              <li>Permissive hypercapnia is safer than stacking.</li>
              <li>
                If MAP is collapsing: disconnect, allow a full expiration, then reconnect on
                a slower vent. Pressors are a bridge.
              </li>
              <li>
                Applied PEEP ≈ 80% of measured auto-PEEP can help triggering. It does not
                empty the lung by itself.
              </li>
            </ul>
          </Section>

          <Section id="leak" title="Leaks: cuff, circuit, fistula">
            <p>
              Inspired VT &gt; expired VT. Volume-time does not return to baseline. The F–V
              loop will not close. Then ask <em>where</em>.
            </p>
            <Table
              heads={["Source", "Clue", "Move"]}
              rows={[
                ["Cuff", "Hiss, soft pilot balloon", "Inflate 20–30 cm H₂O or change the tube"],
                ["Circuit", "Disconnect, loose expiratory limb, water", "Reseat, drain, replace"],
                ["Fistula / BPF", "Chest tube roaring, leak persists after a sealed tube", "Lower mean Paw; do not PEEP a hole closed"],
              ]}
            />
            <WaveCard title="Cuff / circuit leak" kind="leak" />
            <WaveCard title="Bronchopleural fistula" kind="bpf" />
            <p className="mt-4">
              A fistula wants the lowest mean airway pressure that keeps gas exchange
              survivable. Climbing PEEP increases the driving pressure across the hole.
              Independent-lung ventilation or a bronchial blocker is a later conversation;
              the first conversation is “stop feeding it.”
            </p>
          </Section>

          <Section id="dope" title="The crashing ventilated patient — DOPE">
            <p>
              Sudden desat or high-pressure alarm after a stable stretch. Hands on the
              patient, eyes on the scalars, then:
            </p>
            <Table
              heads={["Letter", "Meaning", "What you actually do"]}
              rows={[
                ["D", "Displacement", "ETT depth, mainstem, unplanned extubation. Listen, look, EtCO₂."],
                ["O", "Obstruction", "Suction, bite block, kinks, mucus, bronchospasm. Hold: high PIP, normal Pplat."],
                ["P", "Pneumothorax", "Sudden high PIP and Pplat, shock, unilateral silence. Needle / tube. Do not wait for CXR."],
                ["E", "Equipment", "Circuit dump, empty bag, failed O₂, cuff, water, wrong mode."],
              ]}
            />
            <p className="mt-4">
              If they are dying: disconnect, bag with 100% O₂, feel the compliance of the
              bag. A brick that empties when you wait is auto-PEEP. A brick that stays a
              brick is PTX, mainstem, or a stiff chest wall / abdomen.
            </p>
          </Section>

          <Section id="ards" title="Lung-protective ventilation">
            <p>
              The baby lung is small. 6 mL/kg PBW is the starting VT, not a trophy. If
              driving pressure is still high, go lower and raise RR. Pplat ≤ 30. ΔP
              generally &lt; 15. PEEP opens the lung for oxygenation; it is not a personality.
            </p>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>Wean FiO₂ toward ≤ 0.6 once SpO₂ is 92–96%. Hyperoxia is not a goal.</li>
              <li>Prone for moderate–severe ARDS (P/F ≲ 150) when the shop can do it safely.</li>
              <li>NMB for the first 48 hours if severe asynchrony or refractory hypoxemia.</li>
              <li>Permissive hypercapnia if pH is survivable (~≥ 7.20, context-dependent).</li>
              <li>Recruitment manoeuvres are not routine. They raise IAP and RV afterload.</li>
            </ul>
          </Section>

          <Section id="obstruct" title="Asthma and COPD on the vent">
            <p>
              The dangerous ventilator in obstructive disease is a fast one. These patients
              die of stacking and hypotension, not of a PaCO₂ of 70.
            </p>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>Low RR (10–14), modest VT (6–8 mL/kg), short Ti so Te is long (I:E 1:3–1:5).</li>
              <li>Bronchodilators, steroids, treat the trigger. Heliox is a footnote.</li>
              <li>Watch flow to zero. Hold for auto-PEEP. Watch MAP.</li>
              <li>Arresting? Disconnect. Empty. Then a slow vent, not a faster one.</li>
            </ul>
          </Section>

          <Section id="acs" title="When the abdomen is the chest wall">
            <p>
              The ventilator does not know the abdomen exists. It only sees a stiff
              respiratory system. Abdominal compartment syndrome (ACS) is IAP &gt; 20 mmHg
              with new organ failure — typically oliguria, rising pressors, and high PIP{" "}
              <em>and</em> Pplat. The chest wall is the problem, and the abdomen is the
              chest wall.
            </p>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>
                Measure bladder pressure in any tight abdomen with high Pplat and dying
                kidneys. Physical exam alone is a poor test.
              </li>
              <li>
                Massive resuscitation, pancreatitis, trauma, tight fascia, ascites, and
                high PEEP / prone all raise IAP.
              </li>
              <li>
                Medical adjuncts: NMB, NG decompression, drain ascites, limit further
                volume, modest (not heroic) PEEP.
              </li>
              <li>
                Definitive: decompressive laparotomy (or large-volume paracentesis if the
                contents are liquid). Pplat often falls for free once the chest wall can
                move.
              </li>
              <li>
                Do not recruit these patients. Recruitment and high PEEP transmit into the
                abdomen and can make ACS worse. That is the trap in the advanced cases.
              </li>
            </ul>
          </Section>

          <Section id="rv" title="PEEP is afterload for the right ventricle">
            <p>
              Overdistended alveoli compress extra-alveolar vessels and raise pulmonary
              vascular resistance. Hypoxia and acidosis do the same. The ARDS RV is
              fragile. A beautiful SpO₂ with a falling MAP, rising CVP, and a D-sign is
              not a victory.
            </p>
            <p className="mt-3">
              Best PEEP is the one that opens the lung without emptying the LV. Echo
              before you climb. Ease PEEP, keep VT small, fix the blood gas, support the
              RV (ino / inhaled pulmonary vasodilator). ECMO is the next platform, not
              another 4 cm of PEEP into a D-sign.
            </p>
          </Section>

          <Section id="halo" title="Malignant hyperthermia">
            <p>
              These cases are rare and the delay is what kills. The ventilator often
              speaks first.
            </p>
            <p className="mt-4">
              <strong className="font-semibold text-ink">Malignant hyperthermia</strong> is a
              ryanodine-receptor (RYR1) crisis: uncontrolled sarcoplasmic-reticulum calcium
              release, muscle rigidity, a furnace of CO₂ and heat, mixed acidosis,
              hyperkalemia, rhabdomyolysis. Triggers:{" "}
              <strong className="font-semibold text-ink">succinylcholine</strong> and{" "}
              <strong className="font-semibold text-ink">volatile anesthetics</strong>{" "}
              (sevoflurane, desflurane, isoflurane). Not propofol, not rocuronium, not
              opioids.
            </p>
            <h3 className="mt-6 text-base font-semibold text-ink">Two doorways into the ICU</h3>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>
                <strong className="font-semibold text-ink">Post-RSI with succinylcholine</strong>{" "}
                — masseter rigidity, then a rigid chest, EtCO₂ that will not fall, fever
                that lags the CO₂.
              </li>
              <li>
                <strong className="font-semibold text-ink">Post-op / PACU after volatiles</strong>{" "}
                — they leave the OR still hot, still producing CO₂, sometimes still on a
                circuit that smells like gas.
              </li>
            </ul>
            <h3 className="mt-6 text-base font-semibold text-ink">What the vent shows</h3>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>
                EtCO₂ and PaCO₂ rising <em>despite</em> a high minute ventilation. That is
                production, not dead space (PE would raise the PaCO₂–EtCO₂ gap).
              </li>
              <li>
                Mixed acidosis: respiratory (CO₂) plus metabolic (lactate). HCO₃ falls.
              </li>
              <li>
                High PIP and Pplat from rigidity — a stiff chest wall, not ARDS. NMB will
                not relax it. Dantrolene will.
              </li>
              <li>Tachycardia, rising core temperature, rising K⁺, cola urine later.</li>
            </ul>
            <h3 className="mt-6 text-base font-semibold text-ink">What you actually do</h3>
            <ol className="mt-3 list-decimal space-y-2 pl-5">
              <li>Call for help. In real life: MH hotline 1-800-MH-HYPER (1-800-644-9737).</li>
              <li>Stop the trigger. Volatiles off. Fresh circuit or charcoal filter. High-flow 100% O₂.</li>
              <li>Dantrolene 2.5 mg/kg IV, repeat until EtCO₂, rigidity, and temperature break.</li>
              <li>Hyperventilate. Cool (stop ~38 °C). Treat hyperkalemia (calcium, insulin/glucose — not a CCB).</li>
              <li>Do not give more succinylcholine. Do not give a calcium-channel blocker with dantrolene.</li>
            </ol>
            <p className="mt-4">
              Differential that fools people: inadequate ventilation, thyroid storm, NMS
              (slow, neuroleptics, not succs), sepsis, CO₂ insufflation. The time course
              plus the trigger plus EtCO₂ outrunning VE is MH.
            </p>
          </Section>

          <Section id="lab" title="How to run a case in this lab">
            <p>
              Same language as the other labs. Read the handover. Look at the scalars
              before you touch a slider. Holds are free information. Harmful clicks cost
              score; preferred ones pay a little back.
            </p>
            <ol className="mt-3 list-decimal space-y-2 pl-5">
              <li>Name the mode and the three scalars. Is expiratory flow at zero?</li>
              <li>Split PIP vs Pplat with an inspiratory hold if pressures are high.</li>
              <li>If the rate is “wrong,” decide: double-trigger, auto-trigger, reverse trigger, or missed efforts.</li>
              <li>If they are crashing: DOPE, then dump auto-PEEP or drain a tension, then titrate.</li>
              <li>If the lung is stiff and the belly is tight: measure IAP before you recruit.</li>
              <li>If EtCO₂ outruns VE after succs or volatiles: that is MH. Dantrolene, not another NMB.</li>
            </ol>
            <p className="mt-4">
              Guided mode asks three questions (assess → intervene → synthesize) and then
              walks the preferred path so you can watch the traces change. Free play leaves
              you with the console. Uncorrected hypoxemia, auto-PEEP shock, tension, ACS,
              or untreated MH progresses to pre-arrest and a fail. MH cases sit with the
              other advanced scenarios.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/vent/intro">
                <Button>Open the vent lab</Button>
              </Link>
              <Link to="/vent">
                <Button variant="secondary">Case library</Button>
              </Link>
            </div>
          </Section>
        </article>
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
