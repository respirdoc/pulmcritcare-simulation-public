import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import {
  CaseCard,
  CaseFilterRow,
  CaseLibrarySection,
  CaseSearchField,
} from "@/components/case-library";
import { Button } from "@/components/ui/button";
import { sortedCases, circuitName, type Difficulty, type SimCase } from "@/lib/sim";
import { matchesSearch } from "@/lib/search";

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
  return matchesSearch(`${c.title} ${c.stem} ${circuitName(c)} ${c.id}`, q);
}

function EcmoHome() {
  const [circuit, setCircuit] = useState<CircuitFilter>("all");
  const [level, setLevel] = useState<LevelFilter>("all");
  const [query, setQuery] = useState("");
  const list = useMemo(() => {
    return sortedCases().filter((c) => {
      if (!matchesCircuit(c, circuit)) return false;
      if (level !== "all" && c.difficulty !== level) return false;
      if (!matchesQuery(c, query)) return false;
      return true;
    });
  }, [circuit, level, query]);

  return (
    <AppShell lab="ecmo">
      <div className="mx-auto max-w-7xl px-4 pb-5 pt-6">
        <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">ECMO</h1>
        <p className="mt-2 max-w-2xl text-base leading-relaxed text-ink-muted">
          VV, VA, Avalon, and hybrid circuit cases with a live console.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link to="/ecmo/intro">
            <Button>Introductory session</Button>
          </Link>
          <Link to="/principles">
            <Button variant="secondary">Principles</Button>
          </Link>
        </div>
      </div>

      <CaseLibrarySection
        count={list.length}
        empty={list.length === 0}
        listKey={`${circuit}-${level}-${query}`}
        search={
          <CaseSearchField value={query} onChange={setQuery} placeholder="Search ECMO cases" />
        }
        filters={
          <>
            <CaseFilterRow
              label="Circuit"
              options={CIRCUIT_FILTERS}
              value={circuit}
              onChange={setCircuit}
            />
            <CaseFilterRow
              label="Level"
              options={LEVEL_FILTERS}
              value={level}
              onChange={setLevel}
            />
          </>
        }
      >
        {list.map((c) => (
          <CaseCard
            key={c.id}
            to="/sim/$caseId"
            caseId={c.id}
            title={c.title}
            stem={c.stem}
            level={c.difficulty}
          />
        ))}
      </CaseLibrarySection>
    </AppShell>
  );
}
