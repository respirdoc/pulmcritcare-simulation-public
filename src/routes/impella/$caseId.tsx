import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { Simulator } from "@/components/impella/Simulator";
import { Button } from "@/components/ui/button";
import { getCase } from "@/lib/impella";

export const Route = createFileRoute("/impella/$caseId")({
  component: ImpellaSimPage,
});

function ImpellaSimPage() {
  const { caseId } = Route.useParams();
  const caseDef = getCase(caseId);
  if (!caseDef) {
    return (
      <AppShell lab="impella">
        <main className="mx-auto max-w-lg px-4 py-16 text-center">
          <h1 className="text-xl font-semibold">Case not found</h1>
          <p className="mt-2 text-sm text-ink-muted">That scenario is not in the library.</p>
          <Link to="/impella" className="mt-6 inline-block">
            <Button>Back to cases</Button>
          </Link>
        </main>
      </AppShell>
    );
  }
  return (
    <AppShell lab="impella" simulator>
      <Simulator caseDef={caseDef} />
    </AppShell>
  );
}
