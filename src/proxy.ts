import type { NextRequest } from "next/server";

import { auth0 } from "@/lib/auth0";

/**
 * Next.js 16 renamed the `middleware.ts` convention to `proxy.ts`. The Auth0
 * docs still show `middleware.ts` — both work, but `middleware.ts` prints a
 * deprecation warning on every boot, which is noisy on camera.
 *
 * `auth0.middleware` mounts the auth routes:
 *   /auth/login  /auth/logout  /auth/callback  /auth/profile
 */
export default async function proxy(request: NextRequest) {
  return auth0.middleware(request);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
