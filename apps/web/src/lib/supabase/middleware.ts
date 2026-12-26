import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { authCookieOptions } from "./cookie-domain";

/**
 * Refreshes the Supabase auth session on the network boundary (called from
 * `proxy.ts`, Next 16's middleware file) and reports who is signed in.
 *
 * Standard @supabase/ssr pattern: rebuild the response whenever Supabase rotates
 * the auth cookie so both the browser and downstream Server Components see the
 * fresh token. Returns the (possibly cookie-mutated) response plus the user, so
 * the proxy can gate `/dashboard` without a second round-trip. The client comes back too,
 * for the proxy's subscription check.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      // Same `.tradepals.co` scope as the browser + server clients, so a refresh
      // here never rewrites the shared cookie as host-only.
      ...authCookieOptions(request.headers.get("host")),
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // IMPORTANT: getUser() (not getSession()) — it revalidates the JWT with the
  // auth server, which is what keeps the cookie fresh.
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  return { response, user, error, supabase };
}
