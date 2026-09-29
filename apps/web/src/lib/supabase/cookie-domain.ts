/**
 * The auth cookie's `domain`, shared by all three Supabase clients.
 *
 * ── Why this exists ─────────────────────────────────────────────────────────
 * Sign-in and sign-up run on the **apex** (`tradepals.co`), and the software runs
 * on `app.tradepals.co`. A cookie set without an explicit domain is host-only, so
 * a session created on the apex would simply not be sent to the subdomain — the
 * visitor would sign in, get bounced to the app, and land signed out.
 *
 * Scoping the cookie to `.tradepals.co` makes it valid on the apex, on `www.`
 * and on `app.`, so one sign-in carries across the hand-off.
 *
 * ── Why it keys off the HOST, not the environment ───────────────────────────
 * `localhost` and `*.vercel.app` previews are a single origin, and a browser
 * rejects a `.tradepals.co` cookie on either of them outright — setting it there
 * would break sign-in locally and on every preview. An env check (`VERCEL_ENV`)
 * cannot do this job either: that variable is not in the browser bundle, so
 * `client.ts` would read `undefined`, write the cookie host-only, and quietly
 * undo the sharing on the next token refresh.
 *
 * So the rule is derived from the request's own hostname, which every one of the
 * three clients can see, and all three agree by construction.
 *
 * ⚠️ Every Supabase client must pass this — browser, server and proxy. If one
 * writes the cookie host-only, that client's refresh strips the shared cookie
 * and the session stops crossing the subdomain.
 */
const ROOT = "tradepals.co";

/** `.tradepals.co` on any real TradePals host, `undefined` everywhere else. */
export function authCookieDomain(hostname: string | null | undefined): string | undefined {
  if (!hostname) return undefined;
  // Strip a port (`localhost:3000`, and Host headers generally carry one).
  const host = hostname.split(":")[0].toLowerCase();
  return host === ROOT || host.endsWith(`.${ROOT}`) ? `.${ROOT}` : undefined;
}

/** Spread into `createServerClient` / `createBrowserClient` options. */
export function authCookieOptions(hostname: string | null | undefined) {
  const domain = authCookieDomain(hostname);
  return domain ? { cookieOptions: { domain } } : {};
}
