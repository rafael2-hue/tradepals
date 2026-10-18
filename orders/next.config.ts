import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // This app lives in the TradePals repo but outside its npm workspaces, with its own
  // lockfile: pin the root here so Next doesn't adopt the repo's lockfile as its root.
  turbopack: { root: path.join(__dirname) },
  outputFileTracingRoot: path.join(__dirname),
  // Catalogue parts (a few pages of a PDF, a few hundred rows) are posted to server
  // actions. Vercel caps a request at ~4.5 MB, so the browser keeps each part under this.
  experimental: {
    serverActions: { bodySizeLimit: "4mb" },
  },
};

export default nextConfig;
