"use client";

import { createBrowserClient } from "@supabase/ssr";

/**
 * Browser-side Supabase client for the Business Control Center (WEB-32).
 *
 * Uses the same project + anon key as the phone app, so a web sign-in lands on
 * the exact same account. Auth is cookie-based (via @supabase/ssr) so the
 * session is readable by Server Components and the proxy on the next request.
 */
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
