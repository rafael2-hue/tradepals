import type { Metadata } from "next";
import { AuthProvider } from "@/components/dashboard/AuthProvider";
import AppShell from "@/components/dashboard/AppShell";
import { DEMO_CTX } from "@/lib/demo-data";
import DemoOverlay from "./DemoOverlay";
import DemoTheme from "./DemoTheme";

/**
 * The public live demo (WEB-325): the REAL control-center shell seeded with
 * fixture data, no auth. Embedded in the apex one-pager via a same-origin
 * iframe of /demo/jobs. The proxy remaps any unauthenticated /dashboard/*
 * navigation back into /demo/* (tp_demo cookie), so the app's own links work
 * untouched; routes with no demo mirror land on the [...rest] sign-up card.
 */
export const metadata: Metadata = {
  title: "TradePals — live demo",
  robots: { index: false, follow: false },
};

export default function DemoLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider ctx={DEMO_CTX}>
      <DemoTheme />
      <AppShell>{children}</AppShell>
      <DemoOverlay />
    </AuthProvider>
  );
}
