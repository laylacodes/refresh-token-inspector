"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

/**
 * THE BROKEN PATTERN. Compare with /fixed — the difference is about ten lines.
 *
 * Silent auth runs on every render. When it fails, the page retries by
 * navigating to itself, on the assumption that a fresh load will fix things. It
 * won't: the session is still there, the refresh token is still dead, and the
 * next load fails in exactly the same way. Nothing in this code ever asks
 * whether retrying could possibly help.
 *
 * In production this usually wears a slightly smarter disguise — the failure
 * handler redirects to /auth/login, the login round-trip restores a session that
 * still can't mint a token, and the app bounces the user straight back out. Same
 * loop, more hops, and a URL bar that's much harder to read on camera.
 */

/**
 * A real loop spins as fast as the browser can navigate. This one is slowed to
 * something watchable — and clickable, so you can escape without the devtools.
 */
const DEMO_THROTTLE_MS = 900;

export default function LegacyPage() {
  return (
    <Suspense>
      <LegacyLoop />
    </Suspense>
  );
}

function LegacyLoop() {
  const current = Number(useSearchParams().get("attempt") ?? 1);
  const [state, setState] = useState<"checking" | "ok">("checking");

  useEffect(() => {
    let cancelled = false;
    let retryTimer: number | undefined;

    async function silentAuth() {
      const response = await fetch("/api/token", { cache: "no-store" });
      if (cancelled) return;

      if (response.ok) {
        setState("ok");
        return;
      }

      // Silent auth failed, so try again. And again. And again.
      retryTimer = window.setTimeout(() => {
        window.location.replace(`/legacy?attempt=${current + 1}`);
      }, DEMO_THROTTLE_MS);
    }

    void silentAuth();
    return () => {
      // The escape link unmounts this component via a client-side navigation
      // that leaves the JS context alive — a still-armed timer would yank the
      // user straight back into the loop.
      cancelled = true;
      window.clearTimeout(retryTimer);
    };
  }, [current]);

  return (
    <main className="flex flex-1 items-center justify-center p-8">
      <div className="w-full max-w-md space-y-4 text-center">
        <p className="font-mono text-xs uppercase tracking-widest text-red-400">
          /legacy — broken
        </p>

        {state === "ok" ? (
          <>
            <h1 className="text-xl font-semibold">Silent auth succeeded</h1>
            <p className="text-sm text-muted">
              Nothing to see while the session is healthy. Kill it from the
              dashboard, then come back.
            </p>
          </>
        ) : (
          <>
            <h1 className="text-xl font-semibold">Checking your session…</h1>
            <p className="font-mono text-5xl tabular-nums text-red-400">
              {current}
            </p>
            <p className="text-sm text-muted">
              attempts — and it will keep counting
            </p>
          </>
        )}

        <Link
          href="/dashboard"
          className="inline-block rounded border border-line px-4 py-2 text-sm text-muted hover:text-foreground"
        >
          Escape to dashboard
        </Link>
      </div>
    </main>
  );
}
