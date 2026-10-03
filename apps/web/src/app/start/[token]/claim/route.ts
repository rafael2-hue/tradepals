import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Where the confirmation-email LINK lands (the code is the usual path): the auth
 * callback has already started the session, so spend the pass and open Capture.
 */
export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { origin } = new URL(request.url);
  const supabase = await createClient();
  await supabase.rpc("redeem_signup_pass", { p_token: token });
  return NextResponse.redirect(`${origin}/dashboard/capture`);
}
