import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Clock, Search } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  sortedCases,
  phenotypeName,
  difficultyLabel,
  type Difficulty,
  type RhcCase,
  type RhcPhenotype,
} from "@/lib/rhc";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/rhc/")({ component: RhcHome });

type PhenotypeFilter =
  | "all"
  | "hypovolemic"
  | "cardiogenic"
  | "distributive"
  | "obstructive"
  | "ph"
  | "technical"
  | "mixed"
  | "highoutput";
type LevelFilter = "all" | Difficulty;

const PHENOTYPE_FILTERS: { id: PhenotypeFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "hypovolemic", label: "Hypovolemic" },
  { id: "cardiogenic", label: "Cardiogenic" },
  { id: "distributive", label: "Distributive" },
  { id: "obstructive", label: "Obstructive" },
  { id: "ph", label: "PH" },
  { id: "technical", label: "Technical" },
  { id: "mixed", label: "Mixed" },
  { id: "highoutput", label: "High-output" },
];

const LEVEL_FILTERS: { id: LevelFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "intro", label: "Intro" },
  { id: "intermediate", label: "Intermediate" },
  { id: "advanced", label: "Advanced" },
];

function diffTone(d: Difficulty) {
  if (d === "intro") return "ok" as const;
  if (d === "intermediate") return "warn" as const;
  return "crit" as const;
}

function phenotypeTone(p: RhcPhenotype) {
  if (p === "cardiogenic" || p === "obstructive") return "crit" as const;
  if (p === "hypovolemic" || p === "ph" || p === "mixed") return "warn" as const;
  if (p === "distributive" || p === "highoutput") return "info" as const;
  return "neutral" as const;
}

function RhcHome() {
  const [phenotype, setPhenotype] = useState<PhenotypeFilter>("all");
  const [level, setLevel] = useState<LevelFilter>("all");
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const list = useMemo(() => {
    return sortedCases().filter((c) => {
      if (phenotype !== "all" && c.phenotype !== phenotype) return false;
      if (level !== "all" && c.difficulty !== level) return false;
      if (q) {
        const hay = `${c.title} ${c.stem} ${phenotypeName(c.phenotype)} ${c.id}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [phenotype, level, q]);

  return (
    <AppShell lab="rhc">
      <div className="mx-auto max-w-7xl px-4 pb-12 pt-10">
        <section className="max-w-3xl">
          <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl lg:text-[2.5rem]">
            Read the tracing. Name the shock.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-ink-muted">
            Twenty Swan-Ganz cases with a live waveform console: RA / RV / PA / PCWP,
            CPO and PAPi, pre- versus post-capillary PH, the technical lies a
            catheter can tell, and crises such as venous air embolism — numbers
            move continuously, not as quiz deltas.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/rhc/$caseId" params={{ caseId: "rhc-01" }}>
              <Button>Start with intro case</Button>
            </Link>
            <Link to="/rhc/principles">
              <Button variant="secondary">RHC principles</Button>
            </Link>
          </div>
        </section>
      </div>

      <section id="cases" className="border-t border-rule bg-wash">
        <div className="mx-auto max-w-7xl px-4 py-12 pb-16">
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <h2 className="text-2xl font-semibold tracking-tight text-ink">Case library</h2>
                <p className="mt-1 text-sm text-ink-muted">{list.length} scenarios</p>
              </div>
              <label className="relative block w-full lg:max-w-sm">
                <span className="sr-only">Search RHC cases</span>
                <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-subtle" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search RHC cases"
                  className="h-11 w-full rounded-full border border-border bg-white pl-10 pr-4 text-sm text-ink placeholder:text-subtle focus:border-primary-200 focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </label>
            </div>
            <div className="flex flex-col gap-2">
              <FilterRow
                label="Phenotype"
                options={PHENOTYPE_FILTERS}
                value={phenotype}
                onChange={setPhenotype}
              />
              <FilterRow
                label="Level"
                options={LEVEL_FILTERS}
                value={level}
                onChange={setLevel}
              />
            </div>
          </div>

          {list.length === 0 ? (
            <p className="mt-10 text-sm text-ink-muted">
              No cases match that search. Clear the box or a filter.
            </p>
          ) : (
            <ul className="mt-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {list.map((c) => (
                <li key={c.id}>
                  <CaseCard caseDef={c} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </AppShell>
  );
}

function FilterRow<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="w-16 shrink-0 text-2xs font-semibold uppercase tracking-wider text-subtle">
        {label}
      </span>
      <div className="flex flex-wrap gap-1">
        {options.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => onChange(f.id)}
            className={cn(
              "h-10 rounded-full px-4 text-sm font-medium",
              value === f.id
                ? "bg-primary-25 text-primary-700"
                : "text-ink-muted hover:bg-white hover:text-primary-700",
            )}
          >
            {f.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function CaseCard({ caseDef }: { caseDef: RhcCase }) {
  return (
    <Link
      to="/rhc/$caseId"
      params={{ caseId: caseDef.id }}
      className="group flex h-full flex-col rounded-2xl border border-border bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-primary-200 hover:shadow-md"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Badge tone={phenotypeTone(caseDef.phenotype)}>{phenotypeName(caseDef.phenotype)}</Badge>
          <Badge tone={diffTone(caseDef.difficulty)}>{difficultyLabel(caseDef.difficulty)}</Badge>
        </div>
        <span className="inline-flex items-center gap-1 font-mono text-2xs text-subtle">
          <Clock className="size-3" />
          {caseDef.durationMin} min
        </span>
      </div>
      <h3 className="mt-3 text-base font-semibold leading-snug text-ink group-hover:text-primary-700">
        {caseDef.title}
      </h3>
      <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-ink-muted">
        {caseDef.stem}
      </p>
      <span className="mt-4 text-sm font-semibold text-primary">Open console</span>
    </Link>
  );
}
