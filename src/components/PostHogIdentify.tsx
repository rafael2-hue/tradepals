"use client";

// Cross-surface identity (WEB-407) — the crux of unified funnels. Ties the browser session to
// the Supabase auth user id (the SAME key mobile uses), so a person who signs a quote on the
// phone and pays an invoice on the web resolves to ONE person in PostHog. Rendered inside the
// authed dashboard shell; logout calls resetAnalytics() separately.

import { useEffect } from "react";
import { identifyUser } from "@/lib/analytics/client";

export function PostHogIdentify({ userId, email }: { userId: string; email?: string | null }) {
  useEffect(() => {
    if (userId) identifyUser(userId, email ? { email } : undefined);
  }, [userId, email]);
  return null;
}
