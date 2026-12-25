import { createFileRoute, Link } from "@tanstack/react-router";
import { clickableCardClass } from "@/lib/card";
import { PatientEducationShell } from "@/components/patient-education/PatientEducationShell";
import { EDUCATION_TOPICS } from "@/lib/patient-education";

export const Route = createFileRoute("/patient-education/")({
  component: PatientEducationIndex,
  head: () => ({
    meta: [{ title: "Patient Education · PulmCritCare" }],
  }),
});

function PatientEducationIndex() {
  return (
    <PatientEducationShell>
      <main className="mx-auto max-w-3xl px-4 pb-12 pt-6">
        <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          Patient Education
        </h1>
        <p className="mt-2 text-base leading-relaxed text-ink-muted">
          Plain-language pictures for clinic and bedside conversations.
        </p>
        <ul className="mt-4 grid gap-3">
          {EDUCATION_TOPICS.map((topic) => (
            <li key={topic.slug}>
              <Link to={topic.to} className={clickableCardClass}>
                <h2 className="text-xl font-semibold tracking-tight text-ink">{topic.title}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{topic.blurb}</p>
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </PatientEducationShell>
  );
}
