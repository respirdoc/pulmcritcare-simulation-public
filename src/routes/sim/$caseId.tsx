import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { Simulator } from "@/components/sim/Simulator";
import { Button } from "@/components/ui/button";
import { getCase } from "@/lib/sim";

export const Route = createFileRoute("/sim/$caseId")({
  component: SimPage,
});

function SimPage() {
  const { caseId } = Route.useParams();
  const caseDef = getCase(caseId);
  if (!caseDef) {
    return (
      <AppShell lab="ecmo">
        <main className="mx-auto max-w-lg px-4 py-16 text-center">
          <h1 className="text-xl font-semibold">Case not found</h1>
          <p className="mt-2 text-sm text-ink-muted">That scenario is not in the library.</p>
          <Link to="/ecmo" className="mt-6 inline-block">
            <Button>Back to cases</Button>
          </Link>
        </main>
      </AppShell>
    );
  }
  return (
    <AppShell lab="ecmo" simulator>
      <Simulator caseDef={caseDef} />
    </AppShell>
  );
}
