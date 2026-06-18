"use server";

import { createClient } from "@/lib/supabase/server";

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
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

  if (!row) {
    const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
    const businessName =
      (meta.business_name as string) ||
      (meta.full_name as string) ||
      (meta.name as string) ||
      user.email?.split("@")[0] ||
      "";
    const contactName =
      (meta.full_name as string) || (meta.name as string) || businessName;

    if (businessName) {
      const { error } = await supabase.from("electricians").insert({
        id: user.id,
        business_name: businessName,
        contact_name: contactName,
        email: user.email ?? "",
        slug: `${slugify(businessName)}-${Date.now().toString(36)}`,
      });
      if (!error) row = { id: user.id };
    }
  }

  if (row) {
    // No-op for everyone except a fresh, empty invitee profile.
    try {
      await supabase.rpc("claim_staff_invite");
    } catch {
      // Nothing to claim — expected for most users.
    }
  }

  return { ok: true, needsProfile: !row };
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

  const { error } = await supabase.from("electricians").insert({
    id: user.id,
    business_name: bn,
    contact_name: cn,
    email: user.email ?? "",
    slug: `${slugify(bn)}-${Date.now().toString(36)}`,
  });
  if (error) return { error: error.message };

  try {
    await supabase.rpc("claim_staff_invite");
  } catch {
    // ignore
  }
  return { error: null };
}
