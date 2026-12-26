import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type BedTab = "device" | "patient" | "orders" | "case";

const DEFAULT_TABS: { id: BedTab; label: string }[] = [
  { id: "device", label: "Device" },
  { id: "patient", label: "Patient" },
  { id: "orders", label: "Actions" },
  { id: "case", label: "Case" },
];

export function Bedside({
  tab,
  onTab,
  tabs = DEFAULT_TABS,
  device,
  patient,
  orders,
  casePanel,
  nudge,
}: {
  tab: BedTab;
  onTab: (tab: BedTab) => void;
  tabs?: { id: BedTab; label: string }[];
  device: ReactNode;
  patient: ReactNode;
  orders: ReactNode;
  casePanel: ReactNode;
  nudge?: string;
}) {
  return (
    <>
      <div className="lg:grid lg:grid-cols-12 lg:items-start lg:gap-3">
        <div className="space-y-3 lg:col-span-7">
          <div className={cn(tab !== "device" && "hidden lg:block")}>
            <div key={tab === "device" ? "device-on" : "device-off"} className={tab === "device" ? "view-enter-mobile" : undefined}>
              {device}
            </div>
          </div>
          <div className={cn(tab !== "patient" && "hidden lg:block")}>
            <div key={tab === "patient" ? "patient-on" : "patient-off"} className={tab === "patient" ? "view-enter-mobile" : undefined}>
              {patient}
            </div>
          </div>
        </div>
        <div className="space-y-3 lg:sticky lg:top-14 lg:col-span-5 lg:max-h-[calc(100dvh-4.5rem)] lg:self-start lg:overflow-y-auto">
          <div className={cn(tab !== "orders" && "hidden lg:block")}>
            <div key={tab === "orders" ? "orders-on" : "orders-off"} className={tab === "orders" ? "view-enter-mobile" : undefined}>
              {orders}
            </div>
          </div>
          <div className={cn(tab !== "case" && "hidden lg:block")}>
            <div key={tab === "case" ? "case-on" : "case-off"} className={tab === "case" ? "view-enter-mobile" : undefined}>
              {casePanel}
            </div>
          </div>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 lg:hidden">
        {nudge && tab !== "case" ? (
          <button
            type="button"
            onClick={() => onTab("case")}
            className="pressable flex min-h-11 w-full items-center justify-center border-t border-primary-200 bg-primary-25 px-4 text-sm font-medium text-primary-800"
          >
            {nudge}
          </button>
        ) : null}
        <nav
          className={cn(
            "grid border-t border-border bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md",
            tabs.length === 3 ? "grid-cols-3" : "grid-cols-4",
          )}
          aria-label="Simulator sections"
        >
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onTab(item.id);
                window.scrollTo({ top: 0 });
              }}
              className={cn(
                "pressable min-h-14 text-sm font-medium",
                tab === item.id ? "text-primary-800" : "text-ink-muted",
              )}
              aria-current={tab === item.id ? "page" : undefined}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </div>
    </>
  );
}
