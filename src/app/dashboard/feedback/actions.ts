"use server";

import { getAuthContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const APP_VERSION = "web-1.0.0";
const TYPES = ["issue", "idea", "feature"] as const;

/**
 * WEB-197 — store an in-app feedback submission + fire a notification email so it's seen
 * live. RLS scopes the insert to the submitter; the notification is fire-and-forget.
 */
export async function submitFeedback(input: {
  type: string;
  message: string;
  pageUrl: string;
}): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const type = (TYPES as readonly string[]).includes(input.type) ? input.type : "idea";
  const message = input.message.trim();
  if (!message) return { error: "Add a message first." };

  const supabase = await createClient();
  const { error } = await supabase.from("feedback").insert({
    electrician_id: ctx.userId,
    submitter_email: ctx.email,
    type,
    message,
    page_url: input.pageUrl || null,
    app_version: APP_VERSION,
  });
  if (error) {
    console.error("[submitFeedback] insert failed:", error.message);
    return { error: "Couldn't send your feedback — please try again." };
  }

  // Notify the feedback inbox (non-fatal — the row is already stored).
  try {
    await supabase.functions.invoke("send-feedback", {
      body: {
        type,
        message,
        page_url: input.pageUrl,
        submitter_email: ctx.email,
        business_name: ctx.businessName,
      },
    });
  } catch (e) {
    console.warn("[submitFeedback] notification failed:", e instanceof Error ? e.message : e);
  }
  return { error: null };
}
