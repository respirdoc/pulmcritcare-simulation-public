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
import { sortedCases, deviceName, type Difficulty, type ImpellaMode } from "@/lib/impella";
import { matchesSearch } from "@/lib/search";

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

function ImpellaHome() {
  const [device, setDevice] = useState<DeviceFilter>("all");
  const [level, setLevel] = useState<LevelFilter>("all");
  const [query, setQuery] = useState("");
  const list = useMemo(() => {
    return sortedCases().filter((c) => {
      if (device !== "all" && c.mode !== device) return false;
      if (level !== "all" && c.difficulty !== level) return false;
      return matchesSearch(`${c.title} ${c.stem} ${deviceName(c.mode)} ${c.id}`, query);
    });
  }, [device, level, query]);

  return (
    <AppShell lab="impella">
      <div className="mx-auto max-w-7xl px-4 pb-5 pt-6">
        <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Impella</h1>
        <p className="mt-2 max-w-2xl text-base leading-relaxed text-ink-muted">
          CP, 5.5, RP, and ECMELLA cases with a live AIC.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link to="/impella/intro">
            <Button>Introductory session</Button>
          </Link>
          <Link to="/impella/principles">
            <Button variant="secondary">Principles</Button>
          </Link>
        </div>
      </div>

      <CaseLibrarySection
        count={list.length}
        empty={list.length === 0}
        listKey={`${device}-${level}-${query}`}
        search={
          <CaseSearchField value={query} onChange={setQuery} placeholder="Search Impella cases" />
        }
        filters={
          <>
            <CaseFilterRow
              label="Device"
              options={DEVICE_FILTERS}
              value={device}
              onChange={setDevice}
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
            to="/impella/$caseId"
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
