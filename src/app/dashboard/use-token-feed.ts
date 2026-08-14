"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { decodeAccessToken, fingerprint, type AccessTokenClaims } from "@/lib/jwt";

export type TokenSnapshot = {
  token: string;
  expiresAt: number;
  refreshLabel: string | null;
  claims: AccessTokenClaims | null;
  /** localClock - serverClock, in seconds. Keeps the countdown honest. */
  skew: number;
};

export type FeedEventKind = "session" | "refresh" | "rotation" | "attack" | "error";

/**
 * One access-token/refresh-token pair. A new generation is born on every
 * silent refresh; the pair it replaces is spent and can never be used again.
 */
export type TokenGeneration = {
  id: number;
  tokenPrint: string;
  refreshLabel: string | null;
  bornAt: Date;
};

export type FeedEvent = {
  id: number;
  at: Date;
  kind: FeedEventKind;
  message: string;
  detail?: string;
};

/** How often we ask the server for the access token. */
const POLL_MS = 2000;

/**
 * Polls `/api/token` and turns the differences between consecutive responses
 * into a stream of lifecycle events.
 *
 * Nothing here *causes* a refresh. The SDK refreshes on its own the moment the
 * cached access token is past expiry and someone asks for it; polling just means
 * someone is always asking, so we see it happen within a couple of seconds.
 */
export function useTokenFeed() {
  const [snapshot, setSnapshot] = useState<TokenSnapshot | null>(null);
  const [events, setEvents] = useState<FeedEvent[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [generations, setGenerations] = useState<TokenGeneration[]>([]);
  const [revoked, setRevoked] = useState(false);

  const previous = useRef<{ token: string; refreshLabel: string | null } | null>(null);
  const nextId = useRef(0);
  const nextGenerationId = useRef(1);

  /** For the theft panel: the family is dead the moment Auth0 says so, not
   *  whenever the next poll happens to fail. */
  const revokeFamily = useCallback(() => setRevoked(true), []);

  const log = useCallback((kind: FeedEventKind, message: string, detail?: string) => {
    // Built outside the updater: React double-invokes updaters in dev to catch
    // impurity, so a ref mutation inside one runs twice.
    const event: FeedEvent = { id: nextId.current++, at: new Date(), kind, message, detail };
    setEvents((current) => [event, ...current]);
  }, []);

  const poll = useCallback(async () => {
    let body: {
      token?: string;
      expiresAt?: number;
      fetchedAt?: number;
      refreshLabel?: string | null;
      error?: string;
      message?: string;
    };

    try {
      const response = await fetch("/api/token", { cache: "no-store" });
      body = await response.json();

      if (!response.ok) {
        const message = body.message ?? body.error ?? "Failed to fetch token";
        setError(message);
        log("error", "Token request failed", message);
        if (previous.current) setRevoked(true);
        return;
      }
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : String(cause);
      setError(message);
      log("error", "Token request failed", message);
      return;
    }

    const token = body.token!;
    const refreshLabel = body.refreshLabel ?? null;
    const previousState = previous.current;

    setError(null);
    setSnapshot({
      token,
      expiresAt: body.expiresAt!,
      refreshLabel,
      claims: decodeAccessToken(token),
      skew: Math.floor(Date.now() / 1000) - body.fetchedAt!,
    });

    if (!previousState) {
      log("session", "Session established", refreshLabel ? `rt:${refreshLabel}` : undefined);
    } else {
      if (token !== previousState.token) {
        log("refresh", "Access token refreshed");
      }
      if (refreshLabel && refreshLabel !== previousState.refreshLabel) {
        log("rotation", "Refresh token rotated", `rt:${previousState.refreshLabel} → rt:${refreshLabel}`);
      }
    }

    if (
      !previousState ||
      token !== previousState.token ||
      refreshLabel !== previousState.refreshLabel
    ) {
      const generation: TokenGeneration = {
        id: nextGenerationId.current++,
        tokenPrint: fingerprint(token),
        refreshLabel,
        bornAt: new Date(),
      };
      setGenerations((current) => [...current, generation]);
      // A freshly minted pair is the only proof the family is alive — a plain
      // 200 doesn't count, because a revoked session keeps serving its cached
      // access token until expiry.
      setRevoked(false);
    }

    previous.current = { token, refreshLabel };
  }, [log]);

  useEffect(() => {
    // The first tick is scheduled rather than called inline so every setState
    // happens in a timer callback, the way a subscription should.
    const first = setTimeout(() => void poll(), 0);
    const id = setInterval(() => void poll(), POLL_MS);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [poll]);

  return { snapshot, events, error, generations, revoked, revokeFamily, refetch: poll, log };
}
