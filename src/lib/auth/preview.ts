/**
 * Shared LIVE-PREVIEW OAuth client (server-only — NEVER import from the client).
 *
 * The sandbox serves each live preview on a dynamic `https://*.grok-sandbox.com`
 * URL, which can't be pre-registered per app. The broker instead exposes one
 * shared "preview" client that accepts any
 * `https://*.grok-sandbox.com/api/auth/oauth2/callback/*`.
 * When deployed, a per-app `GROK_AUTH_*` overrides these (see `server.ts`).
 *
 * The client id is public. The client secret is read only from the server
 * environment, with the same empty-as-unset rule as `env()` in `server.ts`.
 * Do not rename it to a `VITE_` variable — that would send it to the browser.
 * When `GROK_PREVIEW_CLIENT_SECRET` is unset and no `GROK_AUTH_CLIENT_SECRET`
 * is injected, federated sign-in stays off and the simulators still run.
 */
function serverEnv(key: string): string | undefined {
  if (typeof process === "undefined") return undefined;
  const value = process.env[key]?.trim();
  return value ? value : undefined;
}

export const PREVIEW_CLIENT_ID = "grok_preview";

/** Server-only. Undefined when `GROK_PREVIEW_CLIENT_SECRET` is unset. */
export const PREVIEW_CLIENT_SECRET = serverEnv("GROK_PREVIEW_CLIENT_SECRET");

/** The shared auth broker issuer (OIDC discovery lives under it). */
export const GROK_ISSUER_DEFAULT = "https://auth.grok.me";

/**
 * Host patterns whose callbacks the preview client accepts. Better Auth derives
 * the live preview's real origin from the request host and validates it against
 * this list (wildcard-matched), so the OAuth `redirect_uri` becomes the concrete
 * `https://<preview-host>/api/auth/oauth2/callback/...` the broker allows.
 */
export const PREVIEW_ALLOWED_HOSTS = ["*.grok-sandbox.com"] as const;
