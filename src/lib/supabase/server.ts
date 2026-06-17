import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

/**
 * Server-side Supabase client for the Business Control Center (WEB-32).
 *
 * Reads the logged-in electrician's session from cookies and talks to the same
 * project as the phone app. Because the request carries the user's JWT, RLS
 * resolves `auth.uid()` to that electrician — so the owner policies on
 * `electricians` / `jobs` / `ai_training` return exactly the same rows the app
 * sees. That is the "shared-account sync" this ticket is about.
 */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Called from a Server Component, where cookies are read-only.
            // The proxy refreshes the session cookie, so this is safe to ignore.
          }
        },
      },
    },
  );
}
