import { createFileRoute, Link } from "@tanstack/react-router";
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
        <p className="mt-3 text-base leading-relaxed text-ink-muted">
          Plain-language pictures for clinic and bedside conversations. These pages
          sit beside the ICU simulators and use the same PulmCritCare styling.
        </p>
        <ul className="mt-6 space-y-3">
          {EDUCATION_TOPICS.map((topic) => (
            <li key={topic.slug}>
              <Link
                to={topic.to}
                className="block rounded-2xl border border-border bg-white p-5 transition hover:border-primary-200"
              >
                <h2 className="text-2xl font-semibold tracking-tight text-ink">{topic.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">{topic.blurb}</p>
                <span className="mt-3 inline-flex text-sm font-semibold text-primary">Open visual</span>
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </PatientEducationShell>
  );
}
