import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { IntroLab } from "@/components/vent/IntroLab";

export const Route = createFileRoute("/vent/intro")({
  component: VentIntroPage,
});

function VentIntroPage() {
  return (
    <AppShell lab="vent" simulator>
      <IntroLab />
    </AppShell>
  );
}
