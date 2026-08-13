"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

/**
 * THE FIX. Same silent auth call as /legacy, one difference: a failure is
 * treated as an answer, not as something to retry.
 *
 * The rule is that a silent-auth failure must terminate in a state the user can
 * act on. Retrying is only correct when something could plausibly have changed
 * between attempts, and a revoked refresh token never changes on its own — so
 * the loop is dead code that happens to run forever.
 */

type State =
  | { status: "checking" }
  | { status: "ok" }
  | { status: "needs-login"; reason: string };

export default function FixedPage() {
  const [state, setState] = useState<State>({ status: "checking" });

  useEffect(() => {
    let cancelled = false;

    async function silentAuth() {
      try {
        const response = await fetch("/api/token", { cache: "no-store" });
        if (cancelled) return;

        if (response.ok) {
          setState({ status: "ok" });
          return;
        }

        const body = await response.json().catch(() => ({}));
        setState({
          status: "needs-login",
          reason: body.message ?? body.error ?? `HTTP ${response.status}`,
        });
      } catch (error) {
        if (cancelled) return;
        setState({
          status: "needs-login",
          reason: error instanceof Error ? error.message : String(error),
        });
      }
    }

    void silentAuth();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="flex flex-1 items-center justify-center p-8">
      <div className="w-full max-w-md space-y-4 text-center">
        <p className="font-mono text-xs uppercase tracking-widest text-emerald-400">
          /fixed — handled
        </p>

        {state.status === "checking" ? (
          <h1 className="text-xl font-semibold">Checking your session…</h1>
        ) : null}

        {state.status === "ok" ? (
          <>
            <h1 className="text-xl font-semibold">Silent auth succeeded</h1>
            <p className="text-sm text-muted">
              Session is healthy. Kill it from the dashboard, then come back.
            </p>
          </>
        ) : null}

        {state.status === "needs-login" ? (
          <>
            <h1 className="text-xl font-semibold">Your session has expired</h1>
            <p className="text-sm text-muted">
              Silent auth failed and there is nothing to retry. Sign in again.
            </p>
            <p className="rounded border border-line bg-panel p-2 font-mono text-xs break-all text-muted">
              {state.reason}
            </p>
            <a
              href="/auth/login?returnTo=/fixed"
              className="inline-block rounded bg-emerald-500 px-4 py-2 text-sm font-medium text-black hover:bg-emerald-400"
            >
              Log in
            </a>
          </>
        ) : null}

        <div>
          <Link
            href="/dashboard"
            className="text-sm text-muted hover:text-foreground"
          >
            Back to dashboard
          </Link>
        </div>
      </div>
    </main>
  );
}
