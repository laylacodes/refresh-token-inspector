"use client";

import { Fragment } from "react";

import type { TokenGeneration } from "./use-token-feed";

/** How many generations stay on screen before the strip starts summarizing. */
const MAX_VISIBLE = 8;

type Props = {
  generations: TokenGeneration[];
  revoked: boolean;
};

/**
 * The access/refresh relationship as a picture: every silent refresh burns the
 * current pair and mints the next, so the strip only ever grows — until reuse
 * detection strikes out the whole family at once.
 */
export function TokenLineage({ generations, revoked }: Props) {
  const visible = generations.slice(-MAX_VISIBLE);
  const hidden = generations.length - visible.length;

  return (
    <section
      className={`rounded border bg-panel p-4 ${revoked ? "border-red-500/40" : "border-line"}`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-sm font-medium text-muted">Token lineage</h2>
          <p className="mt-1 text-xs text-muted">
            Every silent refresh burns the current pair and mints the next
            generation.
          </p>
        </div>
        <span
          className={`rounded-full border px-3 py-1 text-xs ${
            revoked
              ? "border-red-500/40 bg-red-500/10 text-red-300"
              : "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
          }`}
        >
          {revoked ? "family revoked" : "family alive"}
        </span>
      </div>

      {visible.length === 0 ? (
        <p className="mt-3 font-mono text-xs text-muted">
          waiting for the first token…
        </p>
      ) : (
        <div className="mt-3 flex items-center gap-2 overflow-x-auto pb-1">
          {hidden > 0 ? (
            <span className="shrink-0 font-mono text-[11px] text-muted">
              +{hidden} earlier
            </span>
          ) : null}

          {visible.map((generation, index) => {
            const alive = index === visible.length - 1 && !revoked;
            const spentTone = revoked
              ? "line-through decoration-red-400/60"
              : "line-through decoration-line";

            return (
              <Fragment key={generation.id}>
                {index > 0 || hidden > 0 ? (
                  <span aria-hidden className="shrink-0 text-muted">
                    →
                  </span>
                ) : null}
                <div
                  className={`shrink-0 rounded border px-3 py-2 font-mono text-[11px] ${
                    alive
                      ? "border-emerald-500/40 bg-emerald-500/5 text-foreground"
                      : revoked
                        ? "border-red-500/30 bg-red-500/5 text-muted"
                        : "border-line bg-black/30 text-muted"
                  }`}
                >
                  <div
                    className={`text-[10px] uppercase tracking-widest ${
                      alive
                        ? "text-emerald-300"
                        : revoked
                          ? "text-red-300"
                          : "text-muted"
                    }`}
                  >
                    gen {generation.id} ·{" "}
                    {generation.bornAt.toLocaleTimeString(undefined, {
                      hour12: false,
                    })}
                  </div>
                  <div className={`mt-1 ${alive ? "" : spentTone}`}>
                    at:{generation.tokenPrint}
                  </div>
                  <div className={alive ? "" : spentTone}>
                    rt:{generation.refreshLabel ?? "none"}
                  </div>
                </div>
              </Fragment>
            );
          })}
        </div>
      )}

      {revoked ? (
        <p className="mt-2 text-xs text-red-200">
          This family is dead — the session can never mint another generation.
          An already-issued access token keeps working until it expires;
          revocation never reaches access tokens.
        </p>
      ) : null}
    </section>
  );
}
