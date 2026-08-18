# Refresh Token Inspector

A demo app that makes the Auth0 token lifecycle visible: access tokens expiring
on a live countdown, silent refreshes logging themselves as they happen, refresh
token rotation and reuse detection killing a session in front of you, and the
redirect loop that happens when you handle a silent-auth failure badly.

Built for screen recording. Visual clarity beats production-readiness everywhere
the two conflict — see [Not production patterns](#not-production-patterns).

Next.js 16 (App Router) · TypeScript · `@auth0/nextjs-auth0` v4 · Tailwind v4 · no database.

---

## Checkpoints

The repo is a sequence of commits, each a clean working state you can check out
on its own while recording.

| Tag | What it adds |
| --- | --- |
| `checkpoint-1-bare-scaffold` | Auth0 wired up, protected `/dashboard` |
| `checkpoint-2-token-countdown` | Live access-token TTL countdown |
| `checkpoint-3-event-log` | Terminal-style log of silent refreshes |
| `checkpoint-4-reuse-detection` | Replay a rotated refresh token, watch the family die |
| `checkpoint-5-redirect-loop` | `/legacy` (loops) vs `/fixed` (doesn't) |

```bash
git checkout checkpoint-2-token-countdown
```

Each checkpoint has its own section below with what changed and what to show on
camera.

---

## Setup

```bash
npm install
cp .env.example .env.local   # then fill it in
npm run dev
```

### Auth0 tenant configuration

**1. Application** — create a *Regular Web Application*.

- Allowed Callback URLs: `http://localhost:3000/auth/callback`
- Allowed Logout URLs: `http://localhost:3000`
- **Refresh Token Rotation: ON** (Application → Settings → Refresh Token Rotation)
- **Rotation Overlap Period: 0 seconds** (older dashboards call it Reuse
  Interval) — this is what makes checkpoint 4 work. A non-zero overlap gives
  replayed tokens a grace window, and the demo shows nothing.
- Refresh Token Expiration: Absolute Lifetime is fine at the default.

**2. API** — create an API with identifier `https://refresh-token-inspector.demo`
(or anything else, as long as it matches `AUTH0_AUDIENCE`).

- **Token Expiration: 60–90 seconds.** This is the one setting that makes the
  whole demo watchable. The default is 86400 seconds, and nobody is filming a
  24-hour countdown.
- Allow Offline Access: **ON**. Without it Auth0 ignores the `offline_access`
  scope and you get no refresh token.

### Environment

See [`.env.example`](.env.example). `AUTH0_SECRET` is any 32-byte hex string
(`openssl rand -hex 32`).

---

## Checkpoint 1 — Bare scaffold

**What changed.** Auth0 SDK v4 configured in [`src/lib/auth0.ts`](src/lib/auth0.ts)
and mounted in [`src/proxy.ts`](src/proxy.ts), which gives you `/auth/login`,
`/auth/logout`, `/auth/callback` and `/auth/profile` for free. `/dashboard` is a
server component that checks `auth0.getSession()` and redirects if there isn't
one. Dark layout, no polish.

**On camera.** Hit `/dashboard` logged out, get bounced to Auth0, come back
authenticated. Point at `refresh token: present` on the dashboard — that line is
the whole rest of the video. It's there because of two things: `offline_access`
in the scope, and Allow Offline Access on the API.

**Note on `proxy.ts`.** Next.js 16 renamed the `middleware.ts` convention to
`proxy.ts`. The Auth0 docs still show `middleware.ts` and it still works, but it
logs a deprecation warning on every boot. Same file, same export shape, quieter
terminal.

---

## Checkpoint 2 — Token TTL countdown

**What changed.** [`/api/token`](src/app/api/token/route.ts) returns the current
access token to the browser. [`TokenCountdown`](src/app/dashboard/token-countdown.tsx)
decodes it with [`src/lib/jwt.ts`](src/lib/jwt.ts) — display-only, no signature
check — and ticks once a second off the `exp` claim. Green above 30s, amber down
to 15s, red for the last 15, plus a progress bar draining across the token's full
lifetime.

The countdown corrects for clock skew: the route returns its own `fetchedAt`
timestamp and the client offsets against it, so a laptop clock that's a few
seconds out doesn't show a wrong number on camera.

**On camera.** This is the checkpoint that needs the 60–90s API TTL from
[Setup](#auth0-tenant-configuration) — confirm it's set before recording. Load
`/dashboard` and let it run all the way down. It goes amber, then red, then sits
at `0:00` **expired**. That dead zero is the setup for checkpoint 3: nothing is
refreshing it yet.

`fetch again` re-arms the countdown without a page reload, so you can do a second
take without logging out.

If `claims` reads *opaque token*, `AUTH0_AUDIENCE` isn't set — Auth0 only issues a
decodable JWT when you ask for a custom API audience.

---

## Checkpoint 3 — Live refresh event log

**What changed.** The polling loop moved into
[`useTokenFeed`](src/app/dashboard/use-token-feed.ts), which hits `/api/token`
every two seconds and diffs consecutive responses into events. The countdown is
now presentational; [`Inspector`](src/app/dashboard/inspector.tsx) owns the state
so the clock and the log read from the same response.

`/api/token` also started returning `refreshLabel` — eight hex characters of
`sha256(refresh_token)`. The refresh token never reaches the browser, but the
browser can still watch the label change, which is how rotation shows up in the
log.

Three event kinds:

| | |
| --- | --- |
| `[session]` | first token of the page load |
| `[refresh]` | the access token string changed |
| `[rotate]` | the refresh token changed — rotation is on |

**On camera.** Load `/dashboard` and leave it alone. The countdown drains to red,
hits zero, and within about two seconds a `[refresh]` and a `[rotate]` line appear
together and the clock jumps back to full. That pairing is the point: **every
silent refresh burns the refresh token and issues a new one.** Checkpoint 4 is
about what happens to the one that just got burned.

Worth saying out loud while it happens: polling doesn't *cause* the refresh. The
SDK refreshes when the cached token is past expiry and someone asks for it. The
poll just guarantees someone is always asking, so the log sees it within a couple
of seconds instead of whenever the user next clicks something.

If you'd rather the countdown never reach zero — the SDK refreshing *ahead* of
expiry, which is what a real app usually looks like — pass `tokenRefreshBuffer:
10` to the `Auth0Client` in [`src/lib/auth0.ts`](src/lib/auth0.ts).

---

## Checkpoint 4 — Reuse detection

**What changed.** A **Simulate stolen token** button on the dashboard, backed by
[`/api/simulate-theft`](src/app/api/simulate-theft/route.ts). One request walks
the whole story and returns it as a timeline;
[`TheftPanel`](src/app/dashboard/theft-panel.tsx) reveals the steps one per
second and mirrors each into the event log.

What the route actually does:

1. **Capture** `session.tokenSet.refreshToken` — the moment of theft.
2. **Rotate normally** via `getAccessToken({ refresh: true })`. This is an
   ordinary refresh, and it's what spends the captured token.
3. **Replay** the captured token straight at `POST /oauth/token`. Auth0 refuses
   it, and the raw response is rendered as JSON.
4. **Show the access token still works.** Revocation kills refresh tokens, not
   access tokens.
5. **Show the session can't refresh any more.** The family is gone.

**This checkpoint does not work unless the Rotation Overlap Period is 0.** With
a non-zero overlap Auth0 treats the replay as a benign retry and hands back a token, and
step 3 reads *Replay accepted (!)*. The route says so on screen rather than
pretending — but check the setting before you roll.

**On camera.** Start with the pill reading **Session was valid**. Hit the button
and narrate the steps as they land. Two beats are worth slowing down for:

- **Step 3 → 5.** The victim did nothing wrong. Their session dies because
  *someone else* replayed a token. That's the deliberate trade: Auth0 can't tell
  the thief's copy from yours, so it kills the family and makes both of you log
  in again.
- **Step 4.** The access token issued seconds ago keeps working until it expires.
  Revocation doesn't reach back and invalidate it. That leftover window is the
  entire argument for short access-token TTLs, and it's why checkpoint 2 set the
  API to 60 seconds.

Then leave the dashboard running. Once the access token expires, the poll starts
failing and red `[error]` lines pile into the log on their own — the session
visibly rotting in real time. Log out and back in to reset.

---

## Checkpoint 5 — Redirect loop, broken vs fixed

**What changed.** Two routes that make the same silent-auth call and handle
failure differently, plus a **Kill my session** button to put the session in the
state that separates them.

[`/api/kill-session`](src/app/api/kill-session/route.ts) rewrites the session's
token set with an already-expired access token and a refresh token Auth0 will
refuse — but leaves the cookie alone. The app still believes you're logged in; it
just can't get a token any more. That gap is where the loop lives, and it's the
real post-revocation state, reproducible without re-running checkpoint 4.

[`/legacy`](src/app/legacy/page.tsx) retries by navigating to itself on every
failure. [`/fixed`](src/app/fixed/page.tsx) treats the failure as an answer and
renders a login prompt. Diff the two files — it's about ten lines.

**On camera.** Kill the session from the dashboard, then:

- **`/legacy`** — the attempt counter climbs, the URL bar cycles
  `?attempt=1, 2, 3…`, the page flashes. Nothing in that code ever asks whether
  retrying could help. Leave it running a few seconds; the counter does the
  narration for you. Click **Escape to dashboard** to get out.
- **`/fixed`** — same failure, one screen, a **Log in** button, and Auth0's
  actual error printed underneath.

The line worth landing: the bug isn't the failed refresh, it's retrying a call
whose inputs cannot change between attempts. A revoked refresh token is never
going to start working, so the retry is dead code that happens to run forever.

In the wild this usually wears a better disguise — the failure handler redirects
to `/auth/login`, the round-trip restores a session that still can't mint a token,
and the app bounces the user right back out. Same loop, more hops, and a URL bar
that's much harder to read on camera; `/legacy` navigates to itself so the cycle
is legible.

`/legacy` throttles each iteration to 900ms. A real loop spins as fast as the
browser can navigate — the delay makes it watchable and keeps the escape link
clickable.

---

## Not production patterns

Things this app does deliberately that you should not copy:

- Sends access tokens to the browser so the client can decode and display them.
- Replays a spent refresh token on purpose, knowing it will get the session
  revoked (checkpoint 4).
- Rewrites its own session to counterfeit a revoked state (checkpoint 5).
- Retries a call that cannot succeed, forever (`/legacy`, checkpoint 5 — that
  one is the exhibit, not the advice).

They're the point of the demo. They are not a template.
