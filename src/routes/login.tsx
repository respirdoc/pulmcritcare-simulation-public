import { createFileRoute, Link } from "@tanstack/react-router";
import { GROK_PROVIDERS, authEnabled, signIn } from "@/lib/auth/client";
import { Button } from "@/components/ui/button";
import { AppShell } from "@/components/AppShell";

export const Route = createFileRoute("/login")({ component: Login });

function Login() {
  return (
    <AppShell>
      <main className="grid min-h-[70vh] place-items-center px-4 py-12">
        <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-6 shadow-sm">
          <p className="text-sm font-medium uppercase tracking-wide text-primary-700">PulmCritCare Simulation</p>
          <h1 className="mt-2 text-xl font-semibold tracking-tight">Sign in</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Optional. Cases run without an account — sign in to keep a named session.
          </p>
          <div className="mt-6 space-y-2">
            {authEnabled ? (
              GROK_PROVIDERS.map((p) => (
                <Button
                  key={p.providerId}
                  type="button"
                  variant="secondary"
                  className="w-full"
                  onClick={() => signIn(p.providerId, { callbackURL: "/" })}
                >
                  Continue with {p.label}
                </Button>
              ))
            ) : (
              <p className="text-sm text-muted">Sign-in is disabled.</p>
            )}
          </div>
          <Link
            to="/"
            className="mt-6 inline-block text-sm text-ink-muted underline-offset-4 hover:text-primary-700 hover:underline"
          >
            Back to labs
          </Link>
        </div>
      </main>
    </AppShell>
  );
}
