import { Auth0Client } from "@auth0/nextjs-auth0/server";

/**
 * Single shared Auth0 client for the app.
 *
 * Two settings matter for this demo:
 *
 *  - `offline_access` in the scope is what makes Auth0 hand us a refresh token.
 *    Without it there is nothing to rotate and nothing to replay.
 *  - `audience` points at a custom API, which is what lets us set a very short
 *    access-token TTL (60-90s) in the Auth0 dashboard. See README.
 */
export const auth0 = new Auth0Client({
  authorizationParameters: {
    scope: "openid profile email offline_access",
    audience: process.env.AUTH0_AUDIENCE,
    // The demo is Google-only, so skip Auth0's connection-picker page and go
    // straight to Google. Remove this line if more login methods are added.
    connection: "google-oauth2",
  },
});
