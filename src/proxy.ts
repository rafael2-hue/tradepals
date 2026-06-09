import { NextRequest, NextResponse } from "next/server";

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
  "/api", // backing APIs for the above
  "/opengraph-image", // social card
];

export function proxy(req: NextRequest) {
  if (!GATE_ON) return NextResponse.next();

  const { pathname, searchParams } = req.nextUrl;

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
