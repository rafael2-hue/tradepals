"use server";

import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { trackServer } from "@/lib/analytics/server";
import { SIGNUP_COOKIE } from "@/lib/analytics/signup-conversion";
import { isConsumerEmailDomain, COMPANY_EMAIL_ERROR } from "@/lib/consumer-domains";
import { branchCodeOf, safeNext } from "@/lib/next-path";

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Flag a brand-new account for the Google Ads sign-up conversion (<SignupConversion> reads it). */
async function markSignupConversion(): Promise<void> {
  try {
    (await cookies()).set(SIGNUP_COOKIE, "1", {
      path: "/",
      maxAge: 600,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    });
  } catch {
    /* analytics must never break a sign-up */
  }
}

/** Split a full contact name into first + last (everything after the first token). */
function splitName(full: string): { first: string; last: string } {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { first: "", last: "" };
  if (parts.length === 1) return { first: parts[0], last: "" };
  return { first: parts[0], last: parts.slice(1).join(" ") };
}

/**
 * WEB-320 — pre-seed a brand-new workspace with one sample customer, job and
 * certificate so the first thing a signup sees is a working product, not
 * empty states. Every row is named "(sample)" and safe to delete.
 *
 * Only runs for fresh OWNER accounts: invited staff claim into their
 * employer's account (claim_staff_invite flips account_role), and seeding
 * there would drop sample rows into a real team workspace. Fire-and-forget —
 * a seeding failure must never block sign-in.
 */
async function seedSampleWorkspace(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
): Promise<void> {
  try {
    // Post-claim role check — employees don't get sample data.
    const { data: me } = await supabase
      .from("electricians")
      .select("account_role")
      .eq("id", userId)
      .maybeSingle();
    if (me?.account_role && me.account_role !== "owner") return;

    const address = "14 Maple Grove, Manchester M20 3QP";

    // 1 — sample customer (contacts is the electrician-owned CRM table, SPT-448)
    const { data: contact } = await supabase
      .from("contacts")
      .insert({
        electrician_id: userId,
        name: "Alex Taylor (sample)",
        phone: "07700 900123",
        email: "alex.taylor@example.com",
        address,
        notes: "A sample customer to show you around — safe to delete.",
      })
      .select("id")
      .single();

    // 2 — sample job + quote, through the same RPC every real job uses so all
    // constraints/derived fields hold (source must be 'live'|'manual').
    const jobId = crypto.randomUUID();
    const { error: jobErr } = await supabase.rpc("create_guest_job", {
      p_id: jobId,
      p_electrician_id: userId,
      p_customer_name: "Alex Taylor (sample)",
      p_customer_phone: "07700 900123",
      p_customer_email: "alex.taylor@example.com",
      p_source: "manual",
      p_quote: {
        customer_name: "Alex Taylor (sample)",
        customer_address: address,
        customer_description: "Consumer unit is old and a socket in the kitchen has stopped working.",
        job_summary: "Replace consumer unit + investigate kitchen socket (sample)",
        line_items: [
          { description: "Supply + fit 10-way consumer unit", estimated_hours: 4, estimated_cost: 320 },
          { description: "Trace + repair kitchen socket circuit", estimated_hours: 1.5, estimated_cost: 90 },
        ],
        total_estimate_low: 380,
        total_estimate_high: 450,
        notes: "Sample job — safe to delete.",
        urgency: "routine",
        timestamp: new Date().toISOString(),
      },
      p_equipment: [],
      p_conversation: [],
      p_payment_status: "requested",
      p_amount_held: null,
      p_urgency: "routine",
      p_created_at: new Date().toISOString(),
      p_completed_at: null,
    });
    if (!jobErr && contact?.id) {
      // Link the job to the sample customer (jobs.contact_id, WEB-50).
      await supabase.from("jobs").update({ contact_id: contact.id }).eq("id", jobId);
    }

    // 3 — sample certificate (same minimal shape as createEmptyCertificate)
    await supabase.from("eicr_certificates").insert({
      electrician_id: userId,
      certificate_type: "eicr",
      status: "in_progress",
      installation_address: address,
      type_data: {},
    });
  } catch (e) {
    console.error("[seedSampleWorkspace] non-fatal:", e);
  }
}

/**
 * First-load account bootstrap (WEB-32), run at every sign-in entry point.
 *
 * Mirrors AuthContext.checkAndFetchProfile: if the signed-in user has no
 * `electricians` row yet, create one from their signup/social metadata, then
 * fire `claim_staff_invite()` so an invited employee is linked into the
 * inviting account. Returns needsProfile=true only when we couldn't derive a
 * business name (→ the caller routes to /onboarding).
 */
export async function bootstrapAccount(): Promise<{ ok: boolean; needsProfile: boolean }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, needsProfile: false };

  let { data: row } = await supabase
    .from("electricians")
    .select("id")
    .eq("id", user.id)
    .maybeSingle();

  let justCreated = false;
  if (!row) {
    const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
    const businessName =
      (meta.business_name as string) ||
      (meta.full_name as string) ||
      (meta.name as string) ||
      user.email?.split("@")[0] ||
      "";
    const fullName = (meta.full_name as string) || (meta.name as string) || "";
    const derived = splitName(fullName);
    // WEB-412 — company-first: prefer the explicit first/last from company signup,
    // fall back to splitting the OAuth/full name.
    const first = ((meta.first_name as string) || derived.first || "").trim();
    const last = ((meta.last_name as string) || derived.last || "").trim();
    const contactName = fullName || `${first} ${last}`.trim() || businessName;
    // Company email defaults to the auth email; company signups also stash it explicitly.
    const companyEmail = ((meta.company_email as string) || user.email || "").trim();
    const companyPhone = ((meta.company_phone as string) || "").trim();

    if (businessName) {
      const { error } = await supabase.from("electricians").insert({
        id: user.id,
        business_name: businessName,
        contact_name: contactName,
        first_name: first || null,
        last_name: last || null,
        email: user.email ?? "",
        company_email: companyEmail || null,
        phone: companyPhone || null,
        slug: `${slugify(businessName)}-${Date.now().toString(36)}`,
      });
      if (!error) {
        row = { id: user.id };
        justCreated = true;
      }
    }
  }

  if (row) {
    // No-op for everyone except a fresh, empty invitee profile.
    try {
      await supabase.rpc("claim_staff_invite");
    } catch {
      // Nothing to claim — expected for most users.
    }
    // WEB-320 — first sign-in on a brand-new account: seed the sample
    // workspace (after claim, so invited staff are excluded by role).
    if (justCreated) await seedSampleWorkspace(supabase, user.id);
  }

  // WEB-407 — analytics: a brand-new account was created (convergent point for password,
  // OAuth, and email-confirm signups). Fires once per account.
  if (justCreated) {
    await trackServer(user.id, "signup_completed", { source: "web", plan: "payg" });
    await markSignupConversion();
  }

  return { ok: true, needsProfile: !row };
}

export type CompanySignupInput = {
  firstName: string;
  lastName: string;
  companyName: string;
  companyEmail: string;
  companyPhone: string;
  password: string;
  redirectTo: string;
  /** Where they're headed after (the proxy's `next`): the QR at a branch counter lets a personal email through. */
  next?: string | null;
};

/**
 * WEB-412 — company-first signup. Validates the company email domain
 * SERVER-SIDE (the authoritative half of the shared consumer-domain denylist —
 * the form does the same check for instant feedback) then calls Supabase
 * signUp, stashing the company + owner fields in user_metadata so
 * `bootstrapAccount` can create the company row after email verification.
 *
 * Returns needsVerification=true when email confirmation is on (no session yet)
 * — the caller then shows the code-entry step and calls `verifyCompanySignup`.
 */
export async function signUpCompany(
  input: CompanySignupInput,
): Promise<{ error: string | null; needsVerification: boolean }> {
  const firstName = input.firstName.trim();
  const lastName = input.lastName.trim();
  const companyName = input.companyName.trim();
  const companyPhone = input.companyPhone.trim();
  const email = input.companyEmail.trim().toLowerCase();

  if (!firstName || !lastName) return { error: "Enter your first and last name.", needsVerification: false };
  if (!companyName) return { error: "Enter your company name.", needsVerification: false };
  if (!email) return { error: "Enter your company email.", needsVerification: false };
  // Sole traders signing up from a branch's QR mostly use Gmail, Hotmail and the like
  // (founder, 15 Oct 2026); the normal sign-up still asks for a company address.
  if (!branchCodeOf(safeNext(input.next)) && isConsumerEmailDomain(email))
    return { error: COMPANY_EMAIL_ERROR, needsVerification: false };
  if (input.password.length < 6)
    return { error: "Password must be at least 6 characters.", needsVerification: false };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password: input.password,
    options: {
      // Stash company + owner fields so bootstrapAccount can build the profile
      // after verification, even though there's no session yet.
      data: {
        business_name: companyName,
        full_name: `${firstName} ${lastName}`.trim(),
        first_name: firstName,
        last_name: lastName,
        company_email: email,
        company_phone: companyPhone,
      },
      emailRedirectTo: input.redirectTo,
    },
  });
  if (error) return { error: error.message, needsVerification: false };

  // Email confirmation disabled → session already live, create the profile now.
  if (data.session) {
    await bootstrapAccount();
    return { error: null, needsVerification: false };
  }
  return { error: null, needsVerification: true };
}

/**
 * WEB-412 — verify the emailed signup code (reusing Supabase's existing
 * confirmation email / OTP). On success the session is established (cookies set
 * by the SSR client) and the company profile is bootstrapped.
 */
export async function verifyCompanySignup(
  email: string,
  token: string,
): Promise<{ error: string | null }> {
  const code = token.replace(/\s/g, "");
  if (code.length < 6) return { error: "Enter the 6-digit code from your email." };

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({
    email: email.trim().toLowerCase(),
    token: code,
    type: "signup",
  });
  if (error) return { error: error.message };

  await bootstrapAccount();
  return { error: null };
}

/** WEB-412 — resend the signup verification email. */
export async function resendSignupCode(email: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { error } = await supabase.auth.resend({ type: "signup", email: email.trim().toLowerCase() });
  return { error: error?.message ?? null };
}

/** Complete a profile for a signed-in user who has no electricians row yet. */
export async function completeProfile(
  businessName: string,
  contactName: string,
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const bn = businessName.trim();
  const cn = contactName.trim() || bn;
  if (!bn) return { error: "Business name is required" };

  // WEB-412 — split the contact name into first/last and default the company
  // email to the auth email, so a profile completed here matches the company
  // shape new signups get. (No consumer-domain reject here: this is the
  // OAuth/complete-profile fallback, exempt like the OAuth buttons.)
  const { first, last } = splitName(cn);
  const { error } = await supabase.from("electricians").insert({
    id: user.id,
    business_name: bn,
    contact_name: cn,
    first_name: first || null,
    last_name: last || null,
    email: user.email ?? "",
    company_email: user.email ?? "",
    slug: `${slugify(bn)}-${Date.now().toString(36)}`,
  });
  if (error) return { error: error.message };

  try {
    await supabase.rpc("claim_staff_invite");
  } catch {
    // ignore
  }
  // WEB-320 — same sample-workspace seed as bootstrapAccount's fresh-insert path.
  await seedSampleWorkspace(supabase, user.id);
  // WEB-407 — analytics: signup completed via the onboarding profile step.
  await trackServer(user.id, "signup_completed", { source: "web", plan: "payg" });
  await markSignupConversion();
  return { error: null };
}
