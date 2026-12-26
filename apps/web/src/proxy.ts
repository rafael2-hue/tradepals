import { NextRequest, NextResponse } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";
import { APP_ORIGIN } from "@/lib/links";
import { openWhenLocked, readSubscription, SUBSCRIBE_PATH } from "@/lib/subscription";

/**
 * "Coming Soon" gate for the marketing site.
 *
 * Behaviour (so you can keep building while tradepals.co stays parked):
 *   - PRODUCTION (tradepals.co)        → gated → shows /coming-soon
 *   - PREVIEW deploys (branch/PR URLs) → real site (build + review here)
 *   - LOCAL  (`npm run dev`)           → real site
 *
 * Override with the COMING_SOON env var:
 *   - COMING_SOON=0  → force the real site (set this on Production to GO LIVE)
 *   - COMING_SOON=1  → force the gate (e.g. to preview it on a branch)
 *
 * Preview the real site ON production without going live:
 *   visit any URL once with ?preview=<COMING_SOON_BYPASS>; it drops a cookie
 *   that bypasses the gate for that browser.
 *
 * Launch-critical + functional routes ALWAYS stay public so the App Store
 * submission, Universal Links, OAuth and payment links keep working.
 */
const flag = process.env.COMING_SOON; // "1" force on · "0" force off · unset = auto
const vercelEnv = process.env.VERCEL_ENV; // "production" | "preview" | "development" | undefined
const GATE_ON = flag === "1" ? true : flag === "0" ? false : vercelEnv === "production";

const BYPASS = process.env.COMING_SOON_BYPASS;

// Reachable even with the gate on.
const PUBLIC_PREFIXES = [
  "/coming-soon",
  "/privacy",
  "/terms",
  "/support", // App Store support URL — reviewer must reach it behind the gate
  "/.well-known", // Apple AASA + Android assetlinks (deep links)
  "/invite", // invite-claim deep-link flow
  "/pay", // payment links (/pay/[id] re-mint)
  "/p", // WEB-8 branded pay-redirect link — must work behind the gate
  "/branch", // a wholesaler branch's counter board (/branch/<token>) — no sign-in, the link is the key
  "/api", // backing APIs for the above
  "/opengraph-image", // social card
];

// WEB-32 — Business Control Center. These live behind Supabase auth, not behind
// the marketing "Coming Soon" gate: the proxy refreshes the session for them and
// `/dashboard` is members-only (unauthenticated → /login).
const AUTH_PREFIXES = [
  "/dashboard",
  "/login",
  "/signup",
  "/forgot-password",
  "/onboarding",
  "/auth",
  SUBSCRIBE_PATH, // the paywall: start the subscription, and where Stripe Checkout returns to
  "/start", // door sign-up passes (/start/[token]) — signed-out, then the session starts here
];

// Routes that require a signed-in user (everything else in the auth surface is
// reachable signed-out: login, signup, reset, OAuth callback).
const PROTECTED_PREFIXES = ["/dashboard", "/onboarding", SUBSCRIBE_PATH];

// The SOFTWARE — the only thing that moves to app.tradepals.co. Sign-up,
// sign-in, password reset and the OAuth callback deliberately stay on whatever
// host the visitor is already on, so the domain changes once, at the point they
// enter the product. Keep this list narrow: anything added here is a surface the
// marketing site can no longer show.
const APP_PREFIXES = ["/dashboard", "/onboarding", SUBSCRIBE_PATH];

export async function proxy(req: NextRequest) {
  const { pathname, searchParams, search } = req.nextUrl;

  // app.tradepals.co is the control center — land its root on the Inbox (the
  // post-login landing since Home was removed, WEB-465), which redirects to /login
  // if signed out, keeping it separate from the marketing site on the apex.
  const host = req.headers.get("host") ?? "";
  if (host.startsWith("app.") && pathname === "/") {
    const url = req.nextUrl.clone();
    url.pathname = "/dashboard/inbox";
    return NextResponse.redirect(url);
  }

  // The apex (tradepals.co / www.) is the front door and it KEEPS the whole
  // sign-up / sign-in flow. Only the software itself — `/dashboard` and the
  // onboarding that follows it — hands off to app.tradepals.co. So a visitor
  // reads the site, signs up, and only sees the domain change when they land in
  // the product (founder call, 25 Aug 2026; supersedes WEB-452, which sent the
  // whole auth surface to the subdomain).
  //
  // ⚠️ This only works because the Supabase auth cookie is scoped to
  // `.tradepals.co` (lib/supabase/cookie-domain.ts). A session started on the
  // apex has to be readable on `app.` or the hand-off below lands signed out.
  // The OAuth-PKCE concern that motivated WEB-452 is handled the same way:
  // `/auth/callback` now stays on the apex, so the code-verifier cookie is
  // written and read on ONE origin — moving the callback is what used to drop it.
  //
  // The exact apex-host match is inherently production-only: localhost and
  // *.vercel.app previews are a single origin and never match, so they're left
  // alone.
  const isApex = host === "tradepals.co" || host === "www.tradepals.co";
  if (isApex && APP_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return NextResponse.redirect(`${APP_ORIGIN}${pathname}${search}`, 308);
  }

  // WEB-325 — the public live demo (/demo mirrors /dashboard with seeded
  // fixtures, no auth). Mark the browser so the real app's own /dashboard/*
  // links keep working inside the demo (remapped below instead of → /login).
  if (pathname === "/demo" || pathname.startsWith("/demo/")) {
    const res = NextResponse.next();
    res.cookies.set("tp_demo", "1", { path: "/", maxAge: 60 * 60, sameSite: "lax" });
    return res;
  }

  // Control-center surface: keep the auth session fresh, gate members-only routes.
  if (AUTH_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    const { response, user, error, supabase } = await updateSession(req);
    if (PROTECTED_PREFIXES.some((p) => pathname.startsWith(p)) && !user) {
      // Only bounce to /login on a genuinely missing session — NOT when the auth
      // server was briefly unreachable. A transient network blip in getUser()
      // returns no user; without this guard it would log a valid user out. If a
      // session cookie is present and the failure was a network error, let the
      // request through — RLS still protects the data on the page itself.
      const hasSessionCookie = req.cookies
        .getAll()
        .some((c) => c.name.startsWith("sb-") && c.name.includes("auth-token"));
      const networkBlip =
        !!error &&
        (error.status === undefined || error.status === 0 || error.name === "AuthRetryableFetchError");
      if (!(hasSessionCookie && networkBlip)) {
        const url = req.nextUrl.clone();
        // Demo visitors (WEB-325): a /dashboard/* link clicked inside the demo
        // bounces into the /demo mirror (or its sign-up card) instead of /login.
        if (pathname.startsWith("/dashboard") && req.cookies.get("tp_demo")?.value === "1") {
          url.pathname = pathname.replace(/^\/dashboard/, "/demo");
          return NextResponse.redirect(url);
        }
        // The QR on a wholesaler's counter (/dashboard/branch/<code>) is scanned by
        // electricians who mostly have no account yet: start them on sign-up, which
        // brings them back to the branch to join it (founder, 15 Oct 2026).
        url.pathname = /^\/dashboard\/branch\/[a-z0-9-]{3,40}$/.test(pathname) ? "/signup" : "/login";
        // Keep where they were going, so signing in lands there (e.g. /dashboard/door).
        url.search = pathname === "/dashboard" ? "" : `?next=${encodeURIComponent(pathname + search)}`;
        return NextResponse.redirect(url);
      }
    }

    // The paywall (lib/subscription.ts). Checked here, on every dashboard request, so it
    // covers pages, client-side navigation, PDF downloads and server actions alike.
    if (user && (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) && !openWhenLocked(pathname)) {
      const { hasAccess } = await readSubscription(supabase);
      if (!hasAccess) {
        // A save from a page left open: say no, rather than redirect the POST.
        if (req.method !== "GET" && req.method !== "HEAD") {
          return new NextResponse("Your TradePals subscription isn't active.", { status: 402 });
        }
        const url = req.nextUrl.clone();
        url.pathname = SUBSCRIBE_PATH;
        // `_rsc` is Next's own marker on in-app navigations, not part of where they were going.
        url.searchParams.delete("_rsc");
        const to = pathname + url.search;
        url.search = pathname === "/dashboard" ? "" : `?next=${encodeURIComponent(to)}`;
        const redirect = NextResponse.redirect(url);
        // Keep a session cookie that was refreshed on the way through.
        response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
        return redirect;
      }
    }
    return response;
  }

  // Everything else: the marketing "Coming Soon" gate, unchanged.
  if (!GATE_ON) return NextResponse.next();

  if (PUBLIC_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return NextResponse.next();
  }

  // One-time bypass link → cookie, so you can browse the real site on prod.
  if (BYPASS) {
    if (searchParams.get("preview") === BYPASS) {
      const res = NextResponse.next();
      res.cookies.set("cs_bypass", BYPASS, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
      return res;
    }
    if (req.cookies.get("cs_bypass")?.value === BYPASS) {
      return NextResponse.next();
    }
  }

  return NextResponse.rewrite(new URL("/coming-soon", req.url));
}

export const config = {
  // Run on everything except Next internals and static asset files.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|svg|ico|webp|txt|xml|json|woff2?|ttf|otf|map)).*)",
  ],
};
