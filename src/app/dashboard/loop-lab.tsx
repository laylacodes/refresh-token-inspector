"use client";

import { useState } from "react";

import type { FeedEventKind } from "./use-token-feed";

type Props = {
  onEvent: (kind: FeedEventKind, message: string, detail?: string) => void;
};

/**
 * Trigger for the redirect-loop demo: break the session's tokens without
 * clearing the cookie, then visit /legacy and /fixed back to back.
 */
export function LoopLab({ onEvent }: Props) {
  const [killed, setKilled] = useState(false);

  async function killSession() {
    const response = await fetch("/api/kill-session", { method: "POST" });

    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      onEvent("error", "Could not kill session", body.error);
      return;
    }

    setKilled(true);
    onEvent("attack", "Session tokens invalidated", "silent auth will now fail");
  }

  return (
    <section className="rounded border border-line bg-panel p-4">
      <h2 className="text-sm font-medium text-muted">Redirect loop lab</h2>
      <p className="mt-1 max-w-lg text-xs text-muted">
        Break this session&apos;s tokens while leaving the cookie in place — the
        app still thinks you&apos;re logged in, but silent auth can no longer
        succeed. Then open both routes and watch them disagree about what to do
        next.
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          onClick={() => void killSession()}
          className="rounded bg-red-500 px-4 py-2 text-sm font-medium text-black hover:bg-red-400"
        >
          Kill my session
        </button>
        <a
          href="/legacy"
          className="rounded border border-red-500/40 px-4 py-2 text-sm text-red-300 hover:bg-red-500/10"
        >
          /legacy →
        </a>
        <a
          href="/fixed"
          className="rounded border border-emerald-500/40 px-4 py-2 text-sm text-emerald-300 hover:bg-emerald-500/10"
        >
          /fixed →
        </a>
      </div>

      {killed ? (
        <p className="mt-3 font-mono text-xs text-red-300">
          Session tokens invalidated. /legacy will now loop.
        </p>
      ) : null}
    </section>
  );
}
