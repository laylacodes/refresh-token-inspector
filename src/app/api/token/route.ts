import { createHash } from "node:crypto";

import { NextResponse } from "next/server";

import { auth0 } from "@/lib/auth0";

export const dynamic = "force-dynamic";

/**
 * A stable, non-reversible label for a refresh token. The refresh token itself
 * never leaves the server — but the browser still needs to *see* it change to
 * know a rotation happened, so we send eight hex characters of its hash.
 */
function hashLabel(secret: string): string {
  return createHash("sha256").update(secret).digest("hex").slice(0, 8);
}

/**
 * Hands the current access token to the browser so the UI can decode it and
 * count down. A real app keeps access tokens on the server — see the
 * "Not production patterns" section of the README.
 *
 * `getAccessToken()` returns the cached token until it expires, then silently
 * exchanges the refresh token for a new one. Because this is a route handler
 * (not a server component) the SDK can write the rotated tokens back to the
 * session cookie. Polling this route is therefore what *drives* the silent
 * refreshes the event log reports.
 */
export async function GET() {
  const session = await auth0.getSession();

  if (!session) {
    return NextResponse.json({ error: "no_session" }, { status: 401 });
  }

  try {
    const { token, expiresAt } = await auth0.getAccessToken();

    // Re-read the session: getAccessToken may have just rotated the refresh
    // token, and we want the label of the one we now hold, not the old one.
    const current = await auth0.getSession();
    const refreshToken = current?.tokenSet.refreshToken;

    return NextResponse.json({
      token,
      expiresAt,
      fetchedAt: Math.floor(Date.now() / 1000),
      refreshLabel: refreshToken ? hashLabel(refreshToken) : null,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: "token_error",
        message: error instanceof Error ? error.message : String(error),
      },
      { status: 401 },
    );
  }
}
