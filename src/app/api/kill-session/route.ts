import { NextResponse } from "next/server";

import { auth0 } from "@/lib/auth0";

export const dynamic = "force-dynamic";

/**
 * Puts the session into the state it lands in after a refresh token is revoked:
 * an access token that's already expired, and a refresh token Auth0 will refuse.
 *
 * The cookie survives, so the app still believes there's a session — it just
 * can't get a token any more. That gap between "logged in" and "can't get a
 * token" is exactly where the redirect loop lives.
 *
 * This exists so `/legacy` and `/fixed` can be demoed back to back without
 * running the reuse attack every time.
 */
export async function POST() {
  const session = await auth0.getSession();

  if (!session) {
    return NextResponse.json({ error: "no_session" }, { status: 401 });
  }

  await auth0.updateSession({
    ...session,
    tokenSet: {
      ...session.tokenSet,
      accessToken: "demo.invalidated.access-token",
      expiresAt: Math.floor(Date.now() / 1000) - 60,
      refreshToken: "demo-invalidated-refresh-token",
    },
  });

  return NextResponse.json({ ok: true });
}
