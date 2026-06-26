"use server";

import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth";

/** Rotate the caller's calendar feed token (WEB-202) — revokes the old .ics URL. */
export async function rotateCalendarToken(): Promise<{ token: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { token: null };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("rotate_calendar_token");
  if (error) return { token: null };
  return { token: (data as string) ?? null };
}
