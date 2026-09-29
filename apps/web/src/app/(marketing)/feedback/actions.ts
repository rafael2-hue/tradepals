"use server";

import { createClient } from "@/lib/supabase/server";

const KINDS = ["idea", "broken", "confusing"] as const;

/**
 * WEB-325 — marketing-site feedback (anonymous, no login). The in-app path
 * (src/app/dashboard/feedback/actions.ts) can't be reused here: it requires
 * an authenticated electrician and its `feedback` insert is RLS-scoped to the
 * submitter, so an anon visitor can't persist a row. Best effort instead:
 * fire the existing `send-feedback` notification edge function with the anon
 * key so the submission still reaches the feedback inbox, and always show
 * the visitor a thanks.
 */
// TODO WEB-325: persist marketing feedback (needs an anon-safe table/policy — no migrations in this ticket).
export async function submitMarketingFeedback(input: {
  kind: string;
  message: string;
  email: string;
}): Promise<{ error: string | null }> {
  const message = input.message.trim();
  if (!message) return { error: "Add a message first." };
  const kind = (KINDS as readonly string[]).includes(input.kind) ? input.kind : "idea";
  const email = input.email.trim();

  try {
    const supabase = await createClient();
    await supabase.functions.invoke("send-feedback", {
      body: {
        type: kind,
        message,
        page_url: "/feedback",
        submitter_email: email || "anonymous visitor",
        business_name: "Marketing site",
      },
    });
  } catch (e) {
    // Non-fatal — the notification is best effort; the visitor still gets a thanks.
    console.warn(
      "[submitMarketingFeedback] notify failed:",
      e instanceof Error ? e.message : e,
    );
  }
  return { error: null };
}
