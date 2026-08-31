import { createFileRoute, Link } from "@tanstack/react-router";
import { GROK_PROVIDERS, authEnabled, signIn } from "@/lib/auth/client";

export const Route = createFileRoute("/login")({ component: Login });

function Login() {
  return (
    <main className="grid min-h-dvh place-items-center bg-bg px-6 text-fg">
      <div className="w-full max-w-sm rounded-lg border border-line bg-surface p-6">
        <p className="font-mono text-xs tracking-widest text-accent uppercase">Slice Chair</p>
        <h1 className="mt-2 text-2xl font-medium tracking-tight">Sign in</h1>
        <p className="mt-2 text-sm text-muted">Optional — the studio works as a guest.</p>
        <div className="mt-6 space-y-2">
          {authEnabled ? (
            GROK_PROVIDERS.map((p) => (
              <button
                key={p.providerId}
                type="button"
                onClick={() => signIn(p.providerId, { callbackURL: "/" })}
                className="w-full rounded-sm border border-line bg-surface-2 px-4 py-3 text-sm font-medium text-fg transition-colors hover:border-accent/50 hover:bg-surface"
              >
                Continue with {p.label}
              </button>
            ))
          ) : (
            <p className="text-sm text-muted">Sign-in is disabled.</p>
          )}
        </div>
        <Link
          to="/"
          className="mt-6 block text-center text-sm text-muted transition-colors hover:text-fg"
        >
          Back to studio
        </Link>
      </div>
    </main>
  );
}
