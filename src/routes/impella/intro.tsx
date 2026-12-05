import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { IntroLab } from "@/components/impella/IntroLab";

export const Route = createFileRoute("/impella/intro")({
  component: ImpellaIntroPage,
});

function ImpellaIntroPage() {
  return (
    <AppShell lab="impella" simulator>
      <IntroLab />
    </AppShell>
  );
}
