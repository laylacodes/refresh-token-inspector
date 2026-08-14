"use client";

import { useEffect, useState } from "react";

import { fingerprint } from "@/lib/jwt";

import type { TokenSnapshot } from "./use-token-feed";

/** Green above 30s, amber down to 15s, red for the last 15. */
function urgency(secondsLeft: number) {
  if (secondsLeft <= 0) return { text: "text-red-500", bar: "bg-red-500", ring: "border-red-500/40" };
  if (secondsLeft <= 15) return { text: "text-red-400", bar: "bg-red-400", ring: "border-red-400/40" };
  if (secondsLeft <= 30) return { text: "text-amber-400", bar: "bg-amber-400", ring: "border-amber-400/40" };
  return { text: "text-emerald-400", bar: "bg-emerald-400", ring: "border-emerald-400/30" };
}

function clock(seconds: number) {
  const safe = Math.max(0, seconds);
  const mm = Math.floor(safe / 60);
  const ss = safe % 60;
  return `${mm}:${String(ss).padStart(2, "0")}`;
}

type Props = {
  snapshot: TokenSnapshot | null;
  error: string | null;
  onRefetch: () => void;
};

export function TokenCountdown({ snapshot, error, onRefetch }: Props) {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  const [showRaw, setShowRaw] = useState(false);

  // One tick per second drives the whole display.
  useEffect(() => {
    const id = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(id);
  }, []);

  if (error) {
    return (
      <section className="rounded border border-red-500/40 bg-panel p-4">
        <h2 className="text-sm font-medium text-red-400">Access token</h2>
        <p className="mt-2 font-mono text-xs text-red-300">{error}</p>
      </section>
    );
  }

  if (!snapshot) {
    return (
      <section className="rounded border border-line bg-panel p-4">
        <h2 className="text-sm font-medium text-muted">Access token</h2>
        <p className="mt-2 font-mono text-xs text-muted">loading…</p>
      </section>
    );
  }

  const issuedAt = snapshot.claims?.iat ?? snapshot.expiresAt - 86400;
  const lifetime = Math.max(1, snapshot.expiresAt - issuedAt);
  const secondsLeft = snapshot.expiresAt - (now - snapshot.skew);
  const fractionLeft = Math.min(1, Math.max(0, secondsLeft / lifetime));
  const tone = urgency(secondsLeft);
  const expired = secondsLeft <= 0;

  return (
    <section className={`rounded border bg-panel p-4 ${tone.ring}`}>
      <div className="flex items-baseline justify-between">
        <h2 className="text-sm font-medium text-muted">Access token</h2>
        <div className="flex gap-3">
          <button
            onClick={() => setShowRaw((current) => !current)}
            className="text-xs text-muted underline-offset-2 hover:text-foreground hover:underline"
          >
            {showRaw ? "hide raw" : "show raw"}
          </button>
          <button
            onClick={onRefetch}
            className="text-xs text-muted underline-offset-2 hover:text-foreground hover:underline"
          >
            fetch again
          </button>
        </div>
      </div>

      <div className="mt-3 flex items-baseline gap-3">
        <span className={`font-mono text-5xl tabular-nums ${tone.text}`}>
          {clock(secondsLeft)}
        </span>
        <span className="text-xs text-muted">
          {expired ? "expired" : "until expiry"}
        </span>
      </div>

      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-line">
        <div
          className={`h-full transition-[width] duration-1000 ease-linear ${tone.bar}`}
          style={{ width: `${fractionLeft * 100}%` }}
        />
      </div>

      <dl className="mt-4 space-y-1 font-mono text-xs">
        <Row label="token" value={fingerprint(snapshot.token)} />
        <Row label="refresh" value={snapshot.refreshLabel ? `rt:${snapshot.refreshLabel}` : "none"} />
        <Row label="lifetime" value={`${lifetime}s`} />
        {snapshot.claims ? (
          <>
            <Row label="iat" value={new Date(issuedAt * 1000).toLocaleTimeString()} />
            <Row label="exp" value={new Date(snapshot.expiresAt * 1000).toLocaleTimeString()} />
            <Row label="aud" value={[snapshot.claims.aud].flat().filter(Boolean).join(", ")} />
            <Row label="scope" value={snapshot.claims.scope ?? "—"} />
          </>
        ) : (
          <Row
            label="claims"
            value="opaque token — set AUTH0_AUDIENCE to get a JWT"
          />
        )}
      </dl>

      {showRaw ? <RawTokens snapshot={snapshot} /> : null}
    </section>
  );
}

/**
 * The transparency contrast, side by side: an access token is a JWT anyone can
 * decode, a refresh token is an opaque string only Auth0 can read. That
 * asymmetry is why one lives for seconds and the other for weeks.
 */
function RawTokens({ snapshot }: { snapshot: TokenSnapshot }) {
  const segments = snapshot.token.split(".");
  const jwt = segments.length === 3 ? segments : null;

  return (
    <div className="mt-4 space-y-3 border-t border-line pt-4">
      <div>
        <p className="text-[11px] uppercase tracking-widest text-muted">
          access token — a JWT, readable by anyone
        </p>
        <div className="mt-1 max-h-40 overflow-y-auto rounded bg-black/40 p-2 font-mono text-[11px] break-all">
          {jwt ? (
            <>
              <span className="text-sky-300">{jwt[0]}</span>
              <span className="text-muted">.</span>
              <span className="text-violet-300">{jwt[1]}</span>
              <span className="text-muted">.</span>
              <span className="text-emerald-300">{jwt[2]}</span>
            </>
          ) : (
            snapshot.token
          )}
        </div>
        {jwt ? (
          <p className="mt-1 font-mono text-[10px]">
            <span className="text-sky-300">header</span>
            <span className="text-muted"> · </span>
            <span className="text-violet-300">payload</span>
            <span className="text-muted"> · </span>
            <span className="text-emerald-300">signature</span>
            <span className="text-muted">
              {" "}
              — the claims above are just the payload, base64-decoded
            </span>
          </p>
        ) : (
          <p className="mt-1 font-mono text-[10px] text-muted">
            opaque — set AUTH0_AUDIENCE to get a decodable JWT
          </p>
        )}
      </div>

      <div>
        <p className="text-[11px] uppercase tracking-widest text-muted">
          refresh token — opaque, Auth0-only
        </p>
        <div className="mt-1 rounded bg-black/40 p-2 font-mono text-[11px] text-muted">
          {snapshot.refreshLabel
            ? `rt:${snapshot.refreshLabel} — SHA-256 fingerprint; the token itself never leaves the server`
            : "none — is offline_access in the scope, and Allow Offline Access on the API?"}
        </div>
      </div>

      <p className="text-xs text-muted">
        Anyone can decode the access token — that is why it only lives for
        seconds. Only Auth0 can read the refresh token, and only Auth0 needs to:
        it is spent at the token endpoint and nowhere else.
      </p>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-3">
      <dt className="w-20 shrink-0 text-muted">{label}</dt>
      <dd className="break-all">{value}</dd>
    </div>
  );
}
