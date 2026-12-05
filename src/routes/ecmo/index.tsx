import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Clock, Search } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { sortedCases, circuitName, type Difficulty, type SimCase } from "@/lib/sim";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/ecmo/")({ component: EcmoHome });

type CircuitFilter = "all" | "VV" | "VA" | "hybrid";
type LevelFilter = "all" | Difficulty;

const CIRCUIT_FILTERS: { id: CircuitFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "VV", label: "VV" },
  { id: "VA", label: "VA" },
  { id: "hybrid", label: "Hybrid" },
];

const LEVEL_FILTERS: { id: LevelFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "intro", label: "Intro" },
  { id: "intermediate", label: "Intermediate" },
  { id: "advanced", label: "Advanced" },
];

function isHybridCase(c: SimCase) {
  return (
    c.config === "vav" ||
    c.config === "vva" ||
    c.config === "avalon" ||
    c.id === "ecmo-28" ||
    c.id === "ecmo-30"
  );
}

function matchesCircuit(c: SimCase, circuit: CircuitFilter) {
  if (circuit === "all") return true;
  if (circuit === "hybrid") return isHybridCase(c);
  return c.mode === circuit && !isHybridCase(c);
}

function matchesQuery(c: SimCase, q: string) {
  if (!q) return true;
  const hay = `${c.title} ${c.stem} ${circuitName(c)} ${c.id}`.toLowerCase();
  return hay.includes(q);
}

function diffTone(d: Difficulty) {
  if (d === "intro") return "ok" as const;
  if (d === "intermediate") return "warn" as const;
  return "crit" as const;
}

function EcmoHome() {
  const [circuit, setCircuit] = useState<CircuitFilter>("all");
  const [level, setLevel] = useState<LevelFilter>("all");
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const list = useMemo(() => {
    return sortedCases().filter((c) => {
      if (!matchesCircuit(c, circuit)) return false;
      if (level !== "all" && c.difficulty !== level) return false;
      if (!matchesQuery(c, q)) return false;
      return true;
    });
  }, [circuit, level, q]);

  return (
    <AppShell lab="ecmo">
      <div className="mx-auto max-w-7xl px-4 pb-12 pt-10">
        <section className="max-w-3xl">
          <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl lg:text-[2.5rem]">
            Run the circuit. Treat the patient.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-ink-muted">
            Thirty ELSO-style cases with a live console: drainage, recirculation,
            dual-lumen Avalon, V-AV / V-VA Hoffman-clamp splits, membrane efficiency,
            and VA complications — numbers move continuously, not as quiz deltas.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/ecmo/intro">
              <Button>Open the ECMO lab</Button>
            </Link>
            <Link to="/principles">
              <Button variant="secondary">ECMO principles</Button>
            </Link>
          </div>
        </section>

        <section className="mt-10">
          <Link
            to="/ecmo/intro"
            className="group flex flex-col gap-4 rounded-2xl border border-primary-100 bg-primary-25 p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-primary-200 hover:shadow-md sm:flex-row sm:items-center sm:justify-between sm:p-6"
          >
            <div className="max-w-2xl">
              <p className="text-2xs font-semibold uppercase tracking-wider text-primary-700">
                Introductory session
              </p>
              <h2 className="mt-1 text-xl font-semibold tracking-tight text-ink group-hover:text-primary-700">
                A stable patient. Just the circuit.
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                No briefing, no guided questions, no free-play goals. Turn RPM, FdO₂, and
                sweep — switch VV or VA. Watch flow, gases, and vitals — a small screen
                names what changed.
              </p>
            </div>
            <span className="text-sm font-semibold text-primary">Open the ECMO lab</span>
          </Link>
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
              <SearchField value={query} onChange={setQuery} placeholder="Search ECMO cases" />
            </div>
            <div className="flex flex-col gap-2">
              <FilterRow
                label="Circuit"
                options={CIRCUIT_FILTERS}
                value={circuit}
                onChange={setCircuit}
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

function SearchField({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <label className="relative block w-full lg:max-w-sm">
      <span className="sr-only">{placeholder}</span>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-subtle" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-11 w-full rounded-full border border-border bg-white pl-10 pr-4 text-sm text-ink placeholder:text-subtle focus:border-primary-200 focus:outline-none focus:ring-2 focus:ring-primary/20"
      />
    </label>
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
      <span className="w-14 shrink-0 text-2xs font-semibold uppercase tracking-wider text-subtle">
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

function CaseCard({ caseDef }: { caseDef: SimCase }) {
  return (
    <Link
      to="/sim/$caseId"
      params={{ caseId: caseDef.id }}
      className="group flex h-full flex-col rounded-2xl border border-border bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-primary-200 hover:shadow-md"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Badge tone={caseDef.config === "vav" || caseDef.config === "vva" ? "warn" : caseDef.mode === "VA" ? "crit" : "info"}>
            {circuitName(caseDef)}
          </Badge>
          <Badge tone={diffTone(caseDef.difficulty)}>{caseDef.difficulty}</Badge>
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
