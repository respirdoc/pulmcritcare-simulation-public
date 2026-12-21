import type { ReactNode } from "react";
import { AppShell } from "@/components/AppShell";

export function PatientEducationShell({
  children,
}: {
  children: ReactNode;
  crumb?: string;
}) {
  return <AppShell>{children}</AppShell>;
}
