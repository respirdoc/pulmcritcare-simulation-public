import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { IntroLab } from "@/components/sim/IntroLab";

export const Route = createFileRoute("/ecmo/intro")({
  component: EcmoIntroPage,
});

function EcmoIntroPage() {
  return (
    <AppShell lab="ecmo" simulator>
      <IntroLab />
    </AppShell>
  );
}
