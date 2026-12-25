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
    summary: "VV, VA, and hybrid circuits.",
    count: ecmoCases().length,
  },
  {
    to: "/impella" as const,
    name: "Impella",
    summary: "Placement, suction, and purge.",
    count: impellaCases().length,
  },
  {
    to: "/rhc" as const,
    name: "RHC",
    summary: "Waveforms and cardiac power.",
    count: rhcCases().length,
  },
  {
    to: "/vent" as const,
    name: "Ventilator",
    summary: "Modes, scalars, and crises.",
    count: ventCases().length,
  },
];

const VISUALS = [
  {
    to: "/patient-education/pulmonary-hypertension" as const,
    title: "Pulmonary Hypertension",
    summary: "Pre-capillary and post-capillary.",
  },
  {
    to: "/patient-education/dyspnea-hyperinflation" as const,
    title: "Dyspnea and Hyperinflation",
    summary: "Air trapping with faster breathing.",
  },
];

const sectionHeadingClass = "text-3xl font-semibold tracking-tight text-ink sm:text-4xl";
const hubGridClass = "grid auto-rows-fr grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4";
const hubCardClass =
  "flex h-full min-h-[133px] cursor-pointer flex-col rounded-2xl border border-border bg-white p-4 hover:border-primary-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:min-h-0";
const hubCardTitleClass = "text-lg font-semibold leading-snug tracking-tight text-ink";
const hubCardBodyClass = "mt-2 text-sm leading-snug text-ink-muted";

function HubCard({
  to,
  title,
  summary,
  meta,
  heading: Heading,
}: {
  to: (typeof LABS)[number]["to"] | (typeof VISUALS)[number]["to"];
  title: string;
  summary: string;
  meta?: string;
  heading: "h2" | "h3";
}) {
  return (
    <Link to={to} className={hubCardClass}>
      <div className="flex items-baseline justify-between gap-2">
        <Heading className={hubCardTitleClass}>{title}</Heading>
        {meta ? <span className="hidden shrink-0 text-sm text-subtle sm:inline">{meta}</span> : null}
      </div>
      <p className={hubCardBodyClass}>{summary}</p>
      {meta ? <p className="mt-2 text-sm text-subtle sm:hidden">{meta}</p> : null}
    </Link>
  );
}

function Hub() {
  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <header className="max-w-3xl">
          <h1 className={sectionHeadingClass}>Simulators</h1>
          <p className="mt-4 text-lg text-ink-muted">
            ICU simulator cases and clinic conversation visuals.
          </p>
        </header>

        <section className="mt-8" aria-label="Simulation labs">
          <ul className={hubGridClass}>
            {LABS.map((lab) => (
              <li key={lab.to} className="h-full">
                <HubCard
                  to={lab.to}
                  title={lab.name}
                  summary={lab.summary}
                  meta={`${lab.count} cases`}
                  heading="h2"
                />
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-12" aria-label="Clinic Conversations">
          <h2 className={sectionHeadingClass}>Clinic Conversations</h2>
          <ul className={`mt-6 ${hubGridClass}`}>
            {VISUALS.map((visual) => (
              <li key={visual.to} className="h-full">
                <HubCard
                  to={visual.to}
                  title={visual.title}
                  summary={visual.summary}
                  heading="h3"
                />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </AppShell>
  );
}
