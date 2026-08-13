import { NextResponse } from "next/server";

import { auth0 } from "@/lib/auth0";

export const dynamic = "force-dynamic";

/**
 * Hands the current access token to the browser so the UI can decode it and
 * count down. A real app keeps access tokens on the server — see the
 * "Not production patterns" section of the README.
 *
 * `getAccessToken()` returns the cached token until it expires, then silently
 * exchanges the refresh token for a new one. Because this is a route handler
 * (not a server component) the SDK can write the rotated tokens back to the
 * session cookie.
 */
export async function GET() {
  const session = await auth0.getSession();

  if (!session) {
    return NextResponse.json({ error: "no_session" }, { status: 401 });
  }

  try {
    const { token, expiresAt } = await auth0.getAccessToken();

    return NextResponse.json({
      token,
      expiresAt,
      fetchedAt: Math.floor(Date.now() / 1000),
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
