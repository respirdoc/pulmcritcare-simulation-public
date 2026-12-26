import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { clickableCardClass } from "@/lib/card";
import { cn } from "@/lib/utils";

function levelLabel(level: string) {
  if (!level) return level;
  return level.charAt(0).toUpperCase() + level.slice(1);
}

export function CaseSearchField({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <label className="relative block w-full lg:max-w-sm">
      <span className="sr-only">{placeholder}</span>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        className="h-11 w-full rounded-full border border-border bg-white px-4 text-sm text-ink placeholder:text-subtle focus:border-primary-200 focus:outline-none focus:ring-2 focus:ring-primary/20"
      />
    </label>
  );
}

export function CaseFilterRow<T extends string>({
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
      <span className="w-20 shrink-0 text-sm text-ink-muted">{label}</span>
      <div className="flex flex-wrap gap-1">
        {options.map((option) => {
          const selected = value === option.id;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => onChange(option.id)}
              aria-pressed={selected}
              className={cn(
                "pressable h-10 min-w-16 rounded-full px-4 text-sm font-medium",
                selected
                  ? "bg-primary-25 text-primary-700"
                  : "text-ink-muted hover:bg-white hover:text-primary-700",
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function CaseLibrarySection({
  count,
  search,
  filters,
  empty,
  listKey,
  children,
}: {
  count: number;
  search: ReactNode;
  filters: ReactNode;
  empty: boolean;
  listKey?: string;
  children: ReactNode;
}) {
  return (
    <section id="cases" className="border-t border-rule bg-wash">
      <div className="mx-auto max-w-7xl px-4 py-6 pb-12">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-ink">Case library</h2>
              <p className="mt-1 text-sm text-ink-muted">
                {count} {count === 1 ? "case" : "cases"}
              </p>
            </div>
            {search}
          </div>
          <div className="flex flex-col gap-2">{filters}</div>
        </div>

        {empty ? (
          <p className="mt-8 text-sm text-ink-muted">No cases match that search. Clear the box or a filter.</p>
        ) : (
          <ul key={listKey} className="view-enter mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {children}
          </ul>
        )}
      </div>
    </section>
  );
}

type CasePath = "/sim/$caseId" | "/impella/$caseId" | "/rhc/$caseId" | "/vent/$caseId";

export function CaseCard({
  to,
  caseId,
  title,
  stem,
  level,
}: {
  to: CasePath;
  caseId: string;
  title: string;
  stem: string;
  level: string;
}) {
  return (
    <li className="h-full">
      <Link
        to={to}
        params={{ caseId }}
        data-case-card="true"
        className={clickableCardClass}
      >
        <h3 className="text-base font-semibold leading-snug text-ink">{title}</h3>
        <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{stem}</p>
        <p className="mt-2 text-sm text-subtle">{levelLabel(level)}</p>
      </Link>
    </li>
  );
}
