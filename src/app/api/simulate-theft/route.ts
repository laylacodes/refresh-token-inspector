import { createHash } from "node:crypto";

import { NextResponse } from "next/server";

import { auth0 } from "@/lib/auth0";

export const dynamic = "force-dynamic";

export type TheftStep = {
  key: "capture" | "rotate" | "replay" | "stale-token" | "aftermath";
  title: string;
  /** ok = went as planned. bad = the session lost something. info = neutral fact. */
  tone: "ok" | "bad" | "info";
  detail: string;
  payload?: unknown;
};

function label(secret: string): string {
  return createHash("sha256").update(secret).digest("hex").slice(0, 8);
}

function describe(error: unknown): string {
  if (error && typeof error === "object") {
    const candidate = error as { code?: string; message?: string; cause?: { code?: string; message?: string } };
    const parts = [candidate.code, candidate.message, candidate.cause?.code, candidate.cause?.message];
    const joined = parts.filter(Boolean).join(" — ");
    if (joined) return joined;
  }
  return String(error);
}

/**
 * Replays a refresh token directly against Auth0's token endpoint, the way a
 * thief holding a stolen token would.
 */
async function redeemRefreshToken(refreshToken: string) {
  const response = await fetch(`https://${process.env.AUTH0_DOMAIN}/oauth/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      client_id: process.env.AUTH0_CLIENT_ID!,
      client_secret: process.env.AUTH0_CLIENT_SECRET!,
      refresh_token: refreshToken,
    }),
  });

  const text = await response.text();
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }

  return { status: response.status, body };
}

/**
 * Walks the whole reuse-detection story in one request and returns it as a
 * timeline the UI can reveal step by step:
 *
 *   1. capture the current refresh token, the way malware would
 *   2. let the app rotate normally — the captured token is now spent
 *   3. replay the spent token, and watch Auth0 refuse it
 *   4. show that the already-issued access token still works until it expires
 *   5. show that this session can no longer refresh — the family is dead
 *
 * Requires Refresh Token Rotation ON with Rotation Overlap Period 0. See README.
 */
export async function POST() {
  const session = await auth0.getSession();

  if (!session) {
    return NextResponse.json({ error: "no_session" }, { status: 401 });
  }

  const stolen = session.tokenSet.refreshToken;

  if (!stolen) {
    return NextResponse.json(
      {
        error: "no_refresh_token",
        message:
          "This session has no refresh token. Check that offline_access is in the scope and Allow Offline Access is on for the API.",
      },
      { status: 400 },
    );
  }

  const steps: TheftStep[] = [];

  // 1 — capture, before anything rotates it.
  steps.push({
    key: "capture",
    title: "Refresh token captured",
    tone: "info",
    detail: `Copied rt:${label(stolen)} out of the session. This is the moment of theft — from here the attacker holds a token the legitimate app is still using.`,
  });

  // 2 — a perfectly normal refresh. This is what spends the captured token.
  try {
    await auth0.getAccessToken({ refresh: true });
  } catch (error) {
    return NextResponse.json(
      { error: "rotation_failed", message: describe(error) },
      { status: 500 },
    );
  }

  const rotated = await auth0.getSession();
  const currentRefresh = rotated?.tokenSet.refreshToken;

  steps.push({
    key: "rotate",
    title: "App refreshed normally",
    tone: "ok",
    detail: currentRefresh && currentRefresh !== stolen
      ? `Auth0 issued a new access token and rotated the refresh token: rt:${label(stolen)} → rt:${label(currentRefresh)}. The captured token is now spent, and the session is still perfectly valid.`
      : "The refresh token did not change. Refresh Token Rotation is probably off for this application — turn it on, or the next step proves nothing.",
  });

  // 3 — the replay.
  const replay = await redeemRefreshToken(stolen);
  const replayRefused = replay.status >= 400;

  steps.push({
    key: "replay",
    title: replayRefused ? "Replay refused — reuse detected" : "Replay accepted (!)",
    tone: replayRefused ? "ok" : "bad",
    detail: replayRefused
      ? `Auth0 rejected the spent token with HTTP ${replay.status}. Reuse detection just fired: the entire token family is revoked, including the one this session is holding.`
      : `Auth0 accepted the replayed token with HTTP ${replay.status}. That means reuse detection did not fire — check that Refresh Token Rotation is on and the Rotation Overlap Period (formerly Reuse Interval) is 0.`,
    // A refused replay is an error body worth showing verbatim. An accepted one
    // is a live token set — never render that on a screen people record.
    payload: replayRefused
      ? replay.body
      : {
          redacted:
            "Auth0 returned a fresh token set; not rendering live credentials. Set Rotation Overlap Period (Reuse Interval) to 0 and rerun.",
        },
  });

  // 4 — the part people get wrong: the access token is unaffected.
  try {
    const { token, expiresAt } = await auth0.getAccessToken();
    steps.push({
      key: "stale-token",
      title: "Existing access token still works",
      tone: "info",
      detail: `Revocation kills refresh tokens, not access tokens. The one issued a moment ago stays valid until it expires at ${new Date(
        expiresAt * 1000,
      ).toLocaleTimeString()} — roughly ${Math.max(
        0,
        expiresAt - Math.floor(Date.now() / 1000),
      )}s of blast radius, which is exactly why short TTLs matter.`,
      payload: { fingerprint: `${token.slice(0, 6)}…${token.slice(-6)}`, expiresAt },
    });
  } catch (error) {
    steps.push({
      key: "stale-token",
      title: "Access token unavailable",
      tone: "bad",
      detail: describe(error),
    });
  }

  // 5 — but this session can never get another one.
  try {
    await auth0.getAccessToken({ refresh: true });
    steps.push({
      key: "aftermath",
      title: "Session can still refresh (!)",
      tone: "bad",
      detail:
        "The session refreshed successfully, so the family was not revoked. Check the Rotation Overlap Period setting on the application.",
    });
  } catch (error) {
    steps.push({
      key: "aftermath",
      title: "Session is dead",
      tone: "bad",
      detail: `Refreshing this session now fails too: ${describe(error)}. Auth0 revoked the whole family, not just the stolen token — the victim gets logged out along with the attacker. That is the trade, and it is the right one.`,
    });
  }

  return NextResponse.json({ steps });
}
