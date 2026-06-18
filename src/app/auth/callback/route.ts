import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { bootstrapAccount } from "@/app/auth/actions";

/**
 * OAuth / recovery callback (WEB-32). Exchanges the PKCE code for a session,
 * bootstraps the account, then sends the user on (a `next` param lets the
 * password-reset link route through here to establish a session first).
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/dashboard";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const { needsProfile } = await bootstrapAccount();
      const dest = needsProfile ? "/onboarding" : next;
      return NextResponse.redirect(`${origin}${dest}`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent("Could not sign in")}`);
}
