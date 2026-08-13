import Link from "next/link";

import { auth0 } from "@/lib/auth0";

export default async function Home() {
  const session = await auth0.getSession();

  return (
    <main className="flex flex-1 items-center justify-center p-8">
      <div className="w-full max-w-md space-y-6">
        <div>
          <h1 className="text-2xl font-semibold">Refresh Token Inspector</h1>
          <p className="mt-1 text-sm text-muted">
            Watch the Auth0 token lifecycle happen in real time.
          </p>
        </div>

        {session ? (
          <div className="space-y-3">
            <p className="text-sm text-muted">
              Signed in as{" "}
              <span className="text-foreground">
                {session.user.email ?? session.user.sub}
              </span>
            </p>
            <div className="flex gap-3">
              <Link
                href="/dashboard"
                className="rounded bg-emerald-500 px-4 py-2 text-sm font-medium text-black hover:bg-emerald-400"
              >
                Open dashboard
              </Link>
              <a
                href="/auth/logout"
                className="rounded border border-line px-4 py-2 text-sm text-muted hover:text-foreground"
              >
                Log out
              </a>
            </div>
          </div>
        ) : (
          <a
            href="/auth/login"
            className="inline-block rounded bg-emerald-500 px-4 py-2 text-sm font-medium text-black hover:bg-emerald-400"
          >
            Log in
          </a>
        )}
      </div>
    </main>
  );
}
