"use client";

import type { FeedEvent, FeedEventKind } from "./use-token-feed";

const TONE: Record<FeedEventKind, { dot: string; text: string; tag: string }> = {
  session: { dot: "bg-sky-400", text: "text-sky-300", tag: "session" },
  refresh: { dot: "bg-emerald-400", text: "text-emerald-300", tag: "refresh" },
  rotation: { dot: "bg-violet-400", text: "text-violet-300", tag: "rotate" },
  attack: { dot: "bg-orange-400", text: "text-orange-300", tag: "attack" },
  error: { dot: "bg-red-500", text: "text-red-300", tag: " error" },
};

function stamp(at: Date) {
  return at.toLocaleTimeString(undefined, { hour12: false });
}

export function EventLog({ events }: { events: FeedEvent[] }) {
  return (
    <section className="rounded border border-line bg-panel">
      <div className="flex items-baseline justify-between border-b border-line px-4 py-2">
        <h2 className="text-sm font-medium text-muted">Event log</h2>
        <span className="font-mono text-[11px] text-muted">
          {events.length} {events.length === 1 ? "event" : "events"}
        </span>
      </div>

      <div className="h-64 overflow-y-auto bg-black/40 p-3 font-mono text-xs leading-relaxed">
        {events.length === 0 ? (
          <p className="text-muted">waiting for the first token…</p>
        ) : (
          <ul className="space-y-1">
            {events.map((event) => {
              const tone = TONE[event.kind];
              return (
                <li key={event.id} className="flex gap-2">
                  <span
                    aria-hidden
                    className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${tone.dot}`}
                  />
                  <span className="shrink-0 text-muted">{stamp(event.at)}</span>
                  <span className={`shrink-0 ${tone.text}`}>[{tone.tag}]</span>
                  <span className="break-all">
                    {event.message}
                    {event.detail ? (
                      <span className="text-muted"> {event.detail}</span>
                    ) : null}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
