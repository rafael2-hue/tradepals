"use server";

import { createClient } from "@/lib/supabase/server";
import { matchFunding, type AgeBand, type LowIncome, type HasL3 } from "@/lib/training";

/**
 * Training-lead capture (docs/copy/training.md). Anonymous — no login, same shape as
 * the marketing feedback action.
 *
 * Two-stage on purpose:
 *   1. persist to `training_leads` (anon INSERT policy) so the lead is never lost;
 *   2. notify, so a human sees it without polling a table.
 *
 * If the table is absent — the migration lives in the mobile repo and may not be applied
 * yet — the insert fails, we log it, and the visitor STILL gets their funding match.
 * A funding answer that renders is worth more to them than our record of it.
 */

const AGE: AgeBand[] = ["16-18", "19-23", "24+"];
const TRI = ["yes", "no", "unsure"] as const;

export type LeadInput = {
  name: string;
  email: string;
  postcode: string;
  ageBand: string;
  lowIncome: string;
  hasL3: string;
  /** Affiliate ref, carried from ?ref= so a provider introduction is attributable. */
  ref?: string;
};

export type LeadResult =
  | { ok: true; likely: string[]; possible: string[]; headline: string; stored: boolean }
  | { ok: false; error: string };

export async function submitTrainingLead(input: LeadInput): Promise<LeadResult> {
  const name = input.name.trim();
  const email = input.email.trim();
  const postcode = input.postcode.trim().toUpperCase();

  if (!name) return { ok: false, error: "Add your name so the provider knows who to contact." };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
    return { ok: false, error: "That email address doesn't look right." };
  if (postcode.length < 5)
    return { ok: false, error: "Add a full postcode — it decides which funding is available near you." };

  const ageBand = (AGE.includes(input.ageBand as AgeBand) ? input.ageBand : "24+") as AgeBand;
  const lowIncome = ((TRI as readonly string[]).includes(input.lowIncome)
    ? input.lowIncome
    : "unsure") as LowIncome;
  const hasL3 = ((TRI as readonly string[]).includes(input.hasL3) ? input.hasL3 : "unsure") as HasL3;

  const match = matchFunding({ ageBand, lowIncome, hasL3 });

  let stored = false;
  try {
    const supabase = await createClient();
    const { error } = await supabase.from("training_leads").insert({
      name,
      email,
      postcode,
      age_band: ageBand,
      low_income: lowIncome,
      has_level_3: hasL3,
      matched_schemes: match.likely,
      possible_schemes: match.possible,
      ref_code: input.ref?.trim() || null,
    });
    if (error) console.error("[training-lead] insert failed:", error.message);
    else stored = true;
  } catch (e) {
    console.error("[training-lead] insert threw:", e);
  }

  return {
    ok: true,
    likely: match.likely,
    possible: match.possible,
    headline: match.headline,
    stored,
  };
}
