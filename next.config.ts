import type { NextConfig } from "next";

const SUPABASE_URL = "https://rlvypiebdocvcqitdcmf.supabase.co";

const nextConfig: NextConfig = {
  reactStrictMode: true,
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
