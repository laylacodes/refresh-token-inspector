"use client";

import { useCallback, useEffect, useState } from "react";

import { decodeAccessToken, fingerprint, type AccessTokenClaims } from "@/lib/jwt";

type TokenSnapshot = {
  token: string;
  expiresAt: number;
  claims: AccessTokenClaims | null;
  /** localClock - serverClock, in seconds. Keeps the countdown honest. */
  skew: number;
};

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

export function TokenCountdown() {
  const [snapshot, setSnapshot] = useState<TokenSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));

  const fetchToken = useCallback(async () => {
    const response = await fetch("/api/token", { cache: "no-store" });
    const body = await response.json();

    if (!response.ok) {
      setError(body.message ?? body.error ?? "Failed to fetch token");
      return;
    }

    setError(null);
    setSnapshot({
      token: body.token,
      expiresAt: body.expiresAt,
      claims: decodeAccessToken(body.token),
      skew: Math.floor(Date.now() / 1000) - body.fetchedAt,
    });
  }, []);

  useEffect(() => {
    // Scheduled rather than called inline so the resulting setState happens in
    // a timer callback, which is what the effect rules actually want.
    const id = setTimeout(() => void fetchToken(), 0);
    return () => clearTimeout(id);
  }, [fetchToken]);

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
        <button
          onClick={() => void fetchToken()}
          className="text-xs text-muted underline-offset-2 hover:text-foreground hover:underline"
        >
          fetch again
        </button>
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
    </section>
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
