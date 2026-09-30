import type { NextConfig } from "next";

const SUPABASE_URL = "https://rlvypiebdocvcqitdcmf.supabase.co";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Phone testing on the LAN — Next 16 blocks dev requests (HMR, /_next/* assets,
  // server-action origin checks) that arrive with a non-localhost Host header, so
  // hitting :3000 from an iPhone renders but never hydrates. Whitelist the Mac's
  // Bonjour name (stable) + the hotspot/LAN subnets (the IP moves between networks).
  // Dev-only — Next ignores this in a production build.
  allowedDevOrigins: [
    // Tailscale — the reliable route. Stable per-device name + IP that survive
    // network changes, and it works off-LAN. Bonjour (.local) does NOT resolve
    // over iPhone Personal Hotspot, which is why the plain-LAN route failed.
    "admins-macbook-pro.taile81398.ts.net",
    "100.*.*.*", // Tailscale CGNAT range
    // Plain-LAN fallbacks.
    "admins-macbook-pro-9.local", // lowercase — browsers lowercase the Host header
    "172.20.10.*", // iPhone Personal Hotspot
    "192.168.*.*", // home / office Wi-Fi
    "10.*.*.*",
  ],
  // WEB-446 — the voice-fill mic (quote/invoice/certificate autofill) posts base64
  // audio straight to a Server Action, and Next's default body cap is 1 MB, so any
  // recording longer than a few seconds failed with "Body exceeded 1 MB limit".
  // 4 MB keeps us under Vercel's ~4.5 MB serverless request ceiling (raising it further
  // would fail in prod). To make a full customer walkthrough fit under 4 MB, the mic now
  // records mono Opus at ~24 kbps (useMicRecorder), ~5–10× smaller than the default —
  // ~15+ min of speech. Beyond that, audio must be uploaded to storage, not the body.
  experimental: {
    serverActions: { bodySizeLimit: "4mb" },
  },
  // WEB-290 — @react-pdf/renderer pulls in native-ish deps; keep it external so
  // Next doesn't try to bundle it into the server build.
  // WEB-434 — the certificate PDF route (headless Chromium) uses puppeteer-core +
  // @sparticuz/chromium; both are server-only native/binary packages, so keep them
  // external — bundling the Chromium binary would bloat/break the serverless build.
  serverExternalPackages: ["@react-pdf/renderer", "puppeteer-core", "@sparticuz/chromium"],
  async rewrites() {
    return {
      // WEB-8 — branded pay link. tradepals.co/p?token=<X> proxies to the
      // pay-redirect edge fn (logs the click, 302s to Stripe). Query string
      // is forwarded automatically. beforeFiles so it can't be shadowed; /p
      // is a distinct segment so it never collides with /pay/[id] (SPT-124).
      beforeFiles: [
        {
          source: "/p",
          destination: `${SUPABASE_URL}/functions/v1/pay-redirect`,
        },
      ],
    };
  },
  async redirects() {
    return [
      // /about is gone (founder call 2026-08-04): its "The road ahead" timeline
      // published the roadmap — what's next, in the works, the goal — to anyone
      // who looked. Nothing on the site links to it any more, but the page was
      // live for ~2 months, so send old links and search hits to the homepage
      // instead of a 404.
      { source: "/about", destination: "/", permanent: true },
      // The Learn section (courses, funding, colleges, training providers, partners)
      // was removed on 30 September 2026 (founder brief: simpler site, Capture first).
      // Old links and search hits go to the homepage. Temporary (307) on purpose, so
      // browsers don't cache it if any of those pages come back.
      { source: "/training", destination: "/", permanent: false },
      { source: "/training/:path*", destination: "/", permanent: false },
      { source: "/colleges", destination: "/", permanent: false },
      { source: "/partners", destination: "/", permanent: false },
      { source: "/partners/:path*", destination: "/", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: "/.well-known/apple-app-site-association",
        headers: [{ key: "Content-Type", value: "application/json" }],
      },
      {
        source: "/.well-known/assetlinks.json",
        headers: [{ key: "Content-Type", value: "application/json" }],
      },
    ];
  },
};

export default nextConfig;
