import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { sortedCases as ecmoCases } from "@/lib/sim";
import { sortedCases as impellaCases } from "@/lib/impella";
import { sortedCases as rhcCases } from "@/lib/rhc";
import { sortedCases as ventCases } from "@/lib/vent";

export const Route = createFileRoute("/")({ component: Hub });

const LABS = [
  {
    to: "/ecmo" as const,
    name: "ECMO",
    tagline: "Run the circuit. Treat the patient.",
    blurb:
      "VV, VA, Avalon, and hybrid V-AV / V-VA. Drainage, recirculation, Hoffman-clamp splits, and membrane failure on a live console.",
    count: ecmoCases().length,
    detail: "VV · VA · hybrid",
  },
  {
    to: "/impella" as const,
    name: "Impella",
    tagline: "Unload the ventricle. Watch the inlet.",
    blurb:
      "A live AIC: P-levels, placement signal, suction, purge, hemolysis, RV unmask, HIT, and ECMELLA. Waveforms change with the case.",
    count: impellaCases().length,
    detail: "CP · 5.5 · RP · ECMELLA",
  },
  {
    to: "/rhc" as const,
    name: "RHC",
    tagline: "Read the tracing. Name the shock.",
    blurb:
      "Swan-Ganz waveforms, CPO and PAPi, pre- versus post-capillary PH, catheter pitfalls, and crises such as venous air embolism.",
    count: rhcCases().length,
    detail: "shock · waveforms",
  },
  {
    to: "/vent" as const,
    name: "Ventilator",
    tagline: "Read the scalars. Then turn a knob.",
    blurb:
      "VC, PC, and PS/CPAP. Auto-PEEP, leaks, asynchrony, tension physiology, abdominal compartment syndrome, and crises such as malignant hyperthermia.",
    count: ventCases().length,
    detail: "modes · waveforms",
  },
];

function Hub() {
  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-4 pb-16 pt-10">
        <section className="max-w-2xl">
          <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl lg:text-[2.5rem]">
            PulmCritCare Simulation
          </h1>
          <p className="mt-4 text-base leading-relaxed text-ink-muted">
            Bedside trainers for the ICU and the cath lab. Pick a lab, then search
            the case library. Numbers move continuously. The debrief is the attending
            in the doorway. Four labs: ECMO, Impella, RHC, and the ventilator.
          </p>
        </section>

        <section className="mt-10 rounded-2xl border border-border bg-wash p-6 sm:p-8">
          <p className="text-2xs font-semibold uppercase tracking-wider text-primary-700">
            Patient Education
          </p>
          <div className="mt-2 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-semibold tracking-tight text-ink">
                Pictures for clinic conversations
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                Plain-language visuals for patients and families, in the same
                PulmCritCare style as the ICU simulators below.
              </p>
            </div>
            <Link
              to="/patient-education"
              className="inline-flex h-12 shrink-0 items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-fg hover:bg-primary-700"
            >
              Open Patient Education
            </Link>
          </div>
          <div className="mt-5 grid gap-3">
            <Link
              to="/patient-education/pulmonary-hypertension"
              className="flex min-h-14 items-center justify-between rounded-2xl border border-border bg-white px-4 py-3 text-sm font-semibold text-ink hover:border-primary-200"
            >
              Pulmonary Hypertension
              <span className="font-medium text-primary-700">See the circuit</span>
            </Link>
            <Link
              to="/patient-education/dyspnea-hyperinflation"
              className="flex min-h-14 items-center justify-between rounded-2xl border border-border bg-white px-4 py-3 text-sm font-semibold text-ink hover:border-primary-200"
            >
              Dyspnea & Pulmonary Hyperinflation
              <span className="font-medium text-primary-700">See air trapping</span>
            </Link>
          </div>
        </section>

        <ul className="mt-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {LABS.map((lab) => (
            <li key={lab.to}>
              <Link
                to={lab.to}
                className="group flex h-full flex-col rounded-2xl border border-border bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-primary-200 hover:shadow-md"
              >
                <p className="text-2xs font-semibold uppercase tracking-wider text-primary-700">
                  {lab.count} cases · {lab.detail}
                </p>
                <h2 className="mt-2 text-2xl font-semibold tracking-tight text-ink group-hover:text-primary-700">
                  {lab.name}
                </h2>
                <p className="mt-2 text-sm font-medium text-ink">{lab.tagline}</p>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-muted">{lab.blurb}</p>
                <span className="mt-6 text-sm font-semibold text-primary">Open lab</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </AppShell>
  );
}
