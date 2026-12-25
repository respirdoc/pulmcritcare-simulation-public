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
import { sortedCases, phenotypeName, type Difficulty } from "@/lib/rhc";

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
      <div className="mx-auto max-w-7xl px-4 pb-5 pt-6">
        <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">RHC</h1>
        <p className="mt-2 max-w-2xl text-base leading-relaxed text-ink-muted">
          Swan-Ganz cases covering shock, pulmonary hypertension, and catheter pitfalls.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link to="/rhc/$caseId" params={{ caseId: "rhc-01" }}>
            <Button>Intro case</Button>
          </Link>
          <Link to="/rhc/principles">
            <Button variant="secondary">Principles</Button>
          </Link>
        </div>
      </div>

      <CaseLibrarySection
        count={list.length}
        empty={list.length === 0}
        search={<CaseSearchField value={query} onChange={setQuery} placeholder="Search RHC cases" />}
        filters={
          <>
            <CaseFilterRow
              label="Phenotype"
              options={PHENOTYPE_FILTERS}
              value={phenotype}
              onChange={setPhenotype}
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
            to="/rhc/$caseId"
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
