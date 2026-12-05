import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Badge({
  className,
  tone = "neutral",
  children,
}: {
  className?: string;
  tone?: "ok" | "warn" | "crit" | "neutral" | "info";
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-xl px-3 py-1 text-2xs font-semibold uppercase tracking-wide",
        tone === "ok" && "bg-ok/10 text-ok",
        tone === "warn" && "bg-warn/10 text-warn",
        tone === "crit" && "bg-crit/10 text-crit",
        tone === "info" && "bg-primary-25 text-primary-700",
        tone === "neutral" && "bg-elevated text-subtle",
        className,
      )}
    >
      {children}
    </span>
  );
}
