import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Clock, Search } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  sortedCases,
  deviceName,
  type Difficulty,
  type ImpellaCase,
  type ImpellaMode,
} from "@/lib/impella";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/impella/")({ component: ImpellaHome });

type DeviceFilter = "all" | ImpellaMode;
type LevelFilter = "all" | Difficulty;

const DEVICE_FILTERS: { id: DeviceFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "CP", label: "CP" },
  { id: "5.5", label: "5.5" },
  { id: "RP", label: "RP" },
  { id: "ecmella", label: "ECMELLA" },
];

const LEVEL_FILTERS: { id: LevelFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "intro", label: "Intro" },
  { id: "intermediate", label: "Intermediate" },
  { id: "advanced", label: "Advanced" },
];

function modeTone(mode: ImpellaMode) {
  if (mode === "ecmella") return "crit" as const;
  if (mode === "RP") return "warn" as const;
  if (mode === "5.5") return "ok" as const;
  return "info" as const;
}

function diffTone(d: Difficulty) {
  if (d === "intro") return "ok" as const;
  if (d === "intermediate") return "warn" as const;
  return "crit" as const;
}

function ImpellaHome() {
  const [device, setDevice] = useState<DeviceFilter>("all");
  const [level, setLevel] = useState<LevelFilter>("all");
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const list = useMemo(() => {
    return sortedCases().filter((c) => {
      if (device !== "all" && c.mode !== device) return false;
      if (level !== "all" && c.difficulty !== level) return false;
      if (q) {
        const hay = `${c.title} ${c.stem} ${deviceName(c.mode)} ${c.id}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [device, level, q]);

  return (
    <AppShell lab="impella">
      <div className="mx-auto max-w-7xl px-4 pb-12 pt-10">
        <section className="max-w-3xl">
          <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl lg:text-[2.5rem]">
            Unload the ventricle. Watch the inlet.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-ink-muted">
            Sixteen Impella cases with a live AIC: P-levels, suction, malposition,
            afterload, purge, hemolysis, RV failure, HIT, and ECMELLA — numbers move
            continuously, not as quiz deltas.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/impella/intro">
              <Button>Open the Impella lab</Button>
            </Link>
            <Link to="/impella/principles">
              <Button variant="secondary">Impella principles</Button>
            </Link>
          </div>
        </section>

        <section className="mt-10">
          <Link
            to="/impella/intro"
            className="group flex flex-col gap-4 rounded-2xl border border-primary-100 bg-primary-25 p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-primary-200 hover:shadow-md sm:flex-row sm:items-center sm:justify-between sm:p-6"
          >
            <div className="max-w-2xl">
              <p className="text-2xs font-semibold uppercase tracking-wider text-primary-700">
                Introductory session
              </p>
              <h2 className="mt-1 text-xl font-semibold tracking-tight text-ink group-hover:text-primary-700">
                A seated pump. Just the AIC.
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                No briefing, no guided questions, no free-play goals. Turn P-level on a
                filling ventricle — CP, 5.5, or RP. Watch placement, flow, MAP, and CPO — a
                small screen names what changed.
              </p>
            </div>
            <span className="text-sm font-semibold text-primary">Open the Impella lab</span>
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
              <label className="relative block w-full lg:max-w-sm">
                <span className="sr-only">Search Impella cases</span>
                <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-subtle" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search Impella cases"
                  className="h-11 w-full rounded-full border border-border bg-white pl-10 pr-4 text-sm text-ink placeholder:text-subtle focus:border-primary-200 focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </label>
            </div>
            <div className="flex flex-col gap-2">
              <FilterRow label="Device" options={DEVICE_FILTERS} value={device} onChange={setDevice} />
              <FilterRow label="Level" options={LEVEL_FILTERS} value={level} onChange={setLevel} />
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

function CaseCard({ caseDef }: { caseDef: ImpellaCase }) {
  return (
    <Link
      to="/impella/$caseId"
      params={{ caseId: caseDef.id }}
      className="group flex h-full flex-col rounded-2xl border border-border bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-primary-200 hover:shadow-md"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Badge tone={modeTone(caseDef.mode)}>{deviceName(caseDef.mode)}</Badge>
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
      <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-ink-muted">{caseDef.stem}</p>
      <span className="mt-4 text-sm font-semibold text-primary">Open console</span>
    </Link>
  );
}
