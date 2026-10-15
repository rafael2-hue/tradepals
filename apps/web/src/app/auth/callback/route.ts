import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { bootstrapAccount } from "@/app/auth/actions";
import { safeNext, withNext } from "@/lib/next-path";

/**
 * OAuth / recovery callback (WEB-32). Exchanges the PKCE code for a session,
 * bootstraps the account, then sends the user on (a `next` param lets the
 * password-reset link route through here to establish a session first).
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  // Same-site paths only: a `next` like "@evil.com" would otherwise leave the site.
  const next = safeNext(searchParams.get("next"));

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const { needsProfile } = await bootstrapAccount();
      // A new account finishing its details still ends up where it was going.
      const dest = needsProfile ? withNext("/onboarding", next) : (next ?? "/dashboard");
      return NextResponse.redirect(`${origin}${dest}`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent("Could not sign in")}`);
}
