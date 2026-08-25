"use client";

import { createBrowserClient } from "@supabase/ssr";
import { authCookieOptions } from "./cookie-domain";

/**
 * Browser-side Supabase client for the Business Control Center (WEB-32).
 *
 * Uses the same project + anon key as the phone app, so a web sign-in lands on
 * the exact same account. Auth is cookie-based (via @supabase/ssr) so the
 * session is readable by Server Components and the proxy on the next request.
 */
export function createClient() {
  // The cookie is scoped to `.tradepals.co` so a session started on the apex
  // (sign-in and sign-up live there) is still sent to app.tradepals.co.
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    authCookieOptions(typeof window === "undefined" ? null : window.location.hostname),
  );
}
