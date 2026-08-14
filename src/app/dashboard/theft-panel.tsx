"use client";

import { useState } from "react";

import type { TheftStep } from "@/app/api/simulate-theft/route";

import type { FeedEventKind } from "./use-token-feed";

/** Stagger the reveal so the steps land one at a time on camera. */
const REVEAL_MS = 1100;

const TONE = {
  ok: { border: "border-emerald-500/40", text: "text-emerald-300", dot: "bg-emerald-400" },
  bad: { border: "border-red-500/40", text: "text-red-300", dot: "bg-red-500" },
  info: { border: "border-line", text: "text-sky-300", dot: "bg-sky-400" },
} as const;

type Status = "idle" | "running" | "done" | "failed";

const HEADLINE: Record<Status, { text: string; className: string }> = {
  idle: { text: "Session was valid", className: "bg-emerald-500/10 text-emerald-300 border-emerald-500/40" },
  running: { text: "Replaying stolen token…", className: "bg-amber-500/10 text-amber-300 border-amber-500/40" },
  done: { text: "Reuse detected — family revoked", className: "bg-red-500/10 text-red-300 border-red-500/40" },
  failed: { text: "Simulation failed", className: "bg-red-500/10 text-red-300 border-red-500/40" },
};

type Props = {
  onEvent: (kind: FeedEventKind, message: string, detail?: string) => void;
  onFamilyRevoked?: () => void;
};

export function TheftPanel({ onEvent, onFamilyRevoked }: Props) {
  const [status, setStatus] = useState<Status>("idle");
  const [steps, setSteps] = useState<TheftStep[]>([]);
  const [visible, setVisible] = useState(0);
  const [error, setError] = useState<string | null>(null);

  async function simulate() {
    setStatus("running");
    setSteps([]);
    setVisible(0);
    setError(null);
    onEvent("attack", "Simulating stolen refresh token");

    const response = await fetch("/api/simulate-theft", { method: "POST" });
    const body = await response.json();

    if (!response.ok) {
      setStatus("failed");
      setError(body.message ?? body.error ?? "Simulation failed");
      onEvent("error", "Simulation failed", body.message ?? body.error);
      return;
    }

    const received: TheftStep[] = body.steps;
    setSteps(received);

    // Reveal one step at a time, mirroring each into the event log.
    for (const [index, step] of received.entries()) {
      await new Promise((resolve) => setTimeout(resolve, REVEAL_MS));
      setVisible(index + 1);
      onEvent(step.tone === "bad" ? "error" : "attack", step.title);
    }

    setStatus("done");
    onFamilyRevoked?.();
  }

  const headline = HEADLINE[status];

  return (
    <section className="rounded border border-line bg-panel p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-medium text-muted">Reuse detection</h2>
          <p className="mt-1 max-w-lg text-xs text-muted">
            Capture the current refresh token, let the app rotate normally, then
            replay the spent token against Auth0 the way a thief would.
          </p>
        </div>
        <span className={`rounded-full border px-3 py-1 text-xs ${headline.className}`}>
          {headline.text}
        </span>
      </div>

      <button
        onClick={() => void simulate()}
        disabled={status === "running"}
        className="mt-4 rounded bg-orange-500 px-4 py-2 text-sm font-medium text-black hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {status === "running" ? "Running…" : "Simulate stolen token"}
      </button>

      {error ? (
        <p className="mt-3 font-mono text-xs text-red-300">{error}</p>
      ) : null}

      {steps.length > 0 ? (
        <ol className="mt-4 space-y-2">
          {steps.slice(0, visible).map((step, index) => {
            const tone = TONE[step.tone];
            return (
              <li
                key={step.key}
                className={`rounded border bg-black/30 p-3 ${tone.border}`}
              >
                <div className="flex items-center gap-2">
                  <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} />
                  <span className="font-mono text-xs text-muted">{index + 1}</span>
                  <h3 className={`text-sm font-medium ${tone.text}`}>{step.title}</h3>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-muted">{step.detail}</p>
                {step.payload ? (
                  <pre className="mt-2 overflow-x-auto rounded bg-black/50 p-2 font-mono text-[11px] text-foreground">
                    {JSON.stringify(step.payload, null, 2)}
                  </pre>
                ) : null}
              </li>
            );
          })}
        </ol>
      ) : null}

      {status === "done" ? (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded border border-red-500/40 bg-red-500/5 p-3">
          <p className="flex-1 text-xs text-red-200">
            This session can no longer refresh. Its access token keeps working
            until it expires, then the dashboard starts failing — log out and back
            in to reset the demo.
          </p>
          <a
            href="/auth/logout"
            className="rounded bg-red-500 px-3 py-1.5 text-sm font-medium text-black hover:bg-red-400"
          >
            Log out
          </a>
        </div>
      ) : null}
    </section>
  );
}
