import { useEffect, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { AuthSlot } from "@/components/AuthSlot";
import { ScrollStrip } from "@/components/ScrollStrip";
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

function LabsNav({ lab, simulator }: { lab?: LabId; simulator: boolean }) {
  useEffect(() => {
    document.querySelectorAll<HTMLElement>("[data-lab-nav]").forEach((nav) => {
      const strip = nav.closest<HTMLElement>("[data-scroll-strip='labs']");
      if (!strip || strip.clientWidth === 0) return;
      nav.querySelector<HTMLElement>("[data-active='true']")?.scrollIntoView({
        inline: "nearest",
        block: "nearest",
      });
    });
  }, [lab, simulator]);

  return (
    <ScrollStrip
      as="nav"
      aria-label="Labs"
      data-scroll-strip="labs"
      className="flex min-w-0 items-center gap-1"
    >
      <div data-lab-nav="" className="flex items-center gap-1">
        {LABS.map((l) => (
          <Link
            key={l.id}
            to={l.to}
            data-active={lab === l.id ? "true" : "false"}
            className={cn(
              "pressable inline-flex h-9 shrink-0 items-center rounded-full px-3 text-sm font-medium",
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
            className="pressable inline-flex h-9 shrink-0 items-center rounded-full bg-primary-25 px-3 text-sm font-medium text-primary-700 hover:bg-primary-50 hover:text-primary-800"
          >
            Patient Education
          </Link>
        )}
      </div>
    </ScrollStrip>
  );
}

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
          className="pressable inline-flex h-10 items-center whitespace-nowrap rounded-full px-3 text-sm font-medium text-ink-muted hover:bg-primary-25 hover:text-primary-700"
        >
          Principles
        </Link>
      ) : null}
      {trailing}
      <AuthSlot />
    </div>
  );
  const labs = <LabsNav lab={lab} simulator={simulator} />;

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
                  src="/logo-square.svg"
                  alt=""
                  className="h-10 w-10 shrink-0 rounded-[8px]"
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
              <div className="hidden min-w-0 md:block">{labs}</div>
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
