import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { AuthSlot } from "@/components/AuthSlot";
import { cn } from "@/lib/utils";

export type LabId = "ecmo" | "impella" | "rhc" | "vent";

const LABS: { id: LabId; label: string; to: string; subtitle: string }[] = [
  { id: "ecmo", label: "ECMO", to: "/ecmo", subtitle: "ECMO Lab" },
  { id: "impella", label: "Impella", to: "/impella", subtitle: "Impella Lab" },
  { id: "rhc", label: "RHC", to: "/rhc", subtitle: "RHC Lab" },
  { id: "vent", label: "Vent", to: "/vent", subtitle: "Ventilator Lab" },
];

const PRINCIPLES: Record<LabId, string> = {
  ecmo: "/principles",
  impella: "/impella/principles",
  rhc: "/rhc/principles",
  vent: "/vent/principles",
};

export function AppShell({
  children,
  trailing,
  lab,
  simulator = false,
}: {
  children: ReactNode;
  trailing?: ReactNode;
  lab?: LabId;
  /** Case screen: drop the logo bar and keep Principles and Sign in on the top edge. */
  simulator?: boolean;
}) {
  const current = lab ? LABS.find((l) => l.id === lab) : undefined;
  const account = (
    <div className="flex shrink-0 items-center gap-1">
      {lab ? (
        <Link
          to={PRINCIPLES[lab]}
          className="inline-flex h-10 items-center whitespace-nowrap rounded-full px-3 text-sm font-medium text-ink-muted hover:bg-primary-25 hover:text-primary-700"
        >
          Principles
        </Link>
      ) : null}
      {trailing}
      <AuthSlot />
    </div>
  );
  const labs = (
    <nav className="flex min-w-0 items-center gap-1 overflow-x-auto" aria-label="Labs">
      {LABS.map((l) => (
        <Link
          key={l.id}
          to={l.to}
          className={cn(
            "inline-flex h-9 shrink-0 items-center rounded-full px-3 text-sm font-medium",
            lab === l.id
              ? "bg-primary-25 text-primary-700"
              : "text-ink-muted hover:bg-primary-25 hover:text-primary-700",
          )}
        >
          {l.label}
        </Link>
      ))}
      {simulator ? null : (
        <Link
          to="/patient-education"
          className="inline-flex h-9 shrink-0 items-center rounded-full bg-primary-25 px-3 text-sm font-semibold text-primary-700 hover:bg-primary-50 hover:text-primary-800"
        >
          Patient Education
        </Link>
      )}
    </nav>
  );

  return (
    <div className="min-h-dvh bg-bg text-ink">
      <header className="sticky top-0 z-30 border-b border-primary-100/60 bg-bg/90 backdrop-blur-md">
        {simulator ? (
          <div className="mx-auto flex h-12 max-w-7xl items-center gap-2 px-3 sm:px-4">
            <div className="min-w-0 flex-1">{labs}</div>
            {account}
          </div>
        ) : (
          <>
            <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4">
              <Link to="/" className="flex min-w-0 items-center gap-3">
                <img
                  src="/logo.png"
                  alt=""
                  className="h-10 w-auto shrink-0 rounded-xl shadow-sm"
                />
                <span className="min-w-0">
                  <span className="block truncate text-lg font-semibold tracking-tight text-ink">
                    PulmCritCare
                  </span>
                  <span className="hidden text-xs text-subtle sm:block">
                    {current ? current.subtitle : "Simulation"}
                  </span>
                </span>
              </Link>
              <div className="hidden md:block">{labs}</div>
              {account}
            </div>
            <div className="border-t border-rule px-4 py-1.5 md:hidden">{labs}</div>
          </>
        )}
      </header>
      {children}
    </div>
  );
}
