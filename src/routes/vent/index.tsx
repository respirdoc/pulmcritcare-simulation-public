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
import { sortedCases, modeName, type Difficulty, type VentMode } from "@/lib/vent";

export const Route = createFileRoute("/vent/")({ component: VentHome });

type ModeFilter = "all" | VentMode;
type LevelFilter = "all" | Difficulty;

const MODE_FILTERS: { id: ModeFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "VC", label: "VC" },
  { id: "PC", label: "PC" },
  { id: "PSV", label: "PS/CPAP" },
];

const LEVEL_FILTERS: { id: LevelFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "intro", label: "Intro" },
  { id: "intermediate", label: "Intermediate" },
  { id: "advanced", label: "Advanced" },
];

function VentHome() {
  const [mode, setMode] = useState<ModeFilter>("all");
  const [level, setLevel] = useState<LevelFilter>("all");
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const list = useMemo(() => {
    return sortedCases().filter((c) => {
      if (mode !== "all" && c.mode !== mode) return false;
      if (level !== "all" && c.difficulty !== level) return false;
      if (q) {
        const hay = `${c.title} ${c.stem} ${modeName(c.mode)} ${c.id} ${c.debrief.diagnosis}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [mode, level, q]);

  return (
    <AppShell lab="vent">
      <div className="mx-auto max-w-7xl px-4 pb-5 pt-6">
        <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Ventilator</h1>
        <p className="mt-2 max-w-2xl text-base leading-relaxed text-ink-muted">
          VC, PC, and PS/CPAP cases with live scalars and loops.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link to="/vent/intro">
            <Button>Introductory session</Button>
          </Link>
          <Link to="/vent/principles">
            <Button variant="secondary">Principles</Button>
          </Link>
        </div>
      </div>

      <CaseLibrarySection
        count={list.length}
        empty={list.length === 0}
        search={
          <CaseSearchField
            value={query}
            onChange={setQuery}
            placeholder="Search ventilator cases"
          />
        }
        filters={
          <>
            <CaseFilterRow label="Mode" options={MODE_FILTERS} value={mode} onChange={setMode} />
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
            to="/vent/$caseId"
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
