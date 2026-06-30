import type { NextConfig } from "next";

const SUPABASE_URL = "https://rlvypiebdocvcqitdcmf.supabase.co";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // WEB-290 — @react-pdf/renderer pulls in native-ish deps; keep it external so
  // Next doesn't try to bundle it into the server build.
  serverExternalPackages: ["@react-pdf/renderer"],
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
