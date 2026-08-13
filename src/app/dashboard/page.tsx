import { redirect } from "next/navigation";

import { auth0 } from "@/lib/auth0";

import { TokenCountdown } from "./token-countdown";

export default async function DashboardPage() {
  const session = await auth0.getSession();

  if (!session) {
    redirect("/auth/login?returnTo=/dashboard");
  }

  return (
    <main className="flex-1 p-8">
      <div className="mx-auto w-full max-w-3xl space-y-6">
        <header className="flex items-baseline justify-between">
          <div>
            <h1 className="text-xl font-semibold">Dashboard</h1>
            <p className="text-sm text-muted">
              {session.user.email ?? session.user.sub}
            </p>
          </div>
          <a
            href="/auth/logout"
            className="text-sm text-muted hover:text-foreground"
          >
            Log out
          </a>
        </header>

        <TokenCountdown />

        <section className="rounded border border-line bg-panel p-4">
          <h2 className="text-sm font-medium text-muted">Session</h2>
          <dl className="mt-3 space-y-1 font-mono text-xs">
            <div className="flex gap-3">
              <dt className="w-24 shrink-0 text-muted">sub</dt>
              <dd className="break-all">{session.user.sub}</dd>
            </div>
            <div className="flex gap-3">
              <dt className="w-24 shrink-0 text-muted">sid</dt>
              <dd className="break-all">{session.internal.sid}</dd>
            </div>
            <div className="flex gap-3">
              <dt className="w-24 shrink-0 text-muted">refresh token</dt>
              <dd>{session.tokenSet.refreshToken ? "present" : "missing"}</dd>
            </div>
          </dl>
        </section>
      </div>
    </main>
  );
}
