import { createClient } from "@/lib/supabase/server";
import { resolveCustomerName } from "@/lib/job-customer";
import { type StaffMember, type StaffInvite, type StaffPresence } from "@/lib/team-types";

export type { StaffMember, StaffInvite, StaffRole, StaffCapability, StaffPresence } from "@/lib/team-types";
export { STAFF_CAPABILITIES, ROLE_META } from "@/lib/team-types";

/**
 * Team server layer (WEB-35). The roster is read via the `list_account_staff`
 * RPC (NOT a direct select) — it returns only safe columns for the caller's
 * account, scoped server-side by account_root. Mirrors the app's `staff.ts`.
 */

/** Everyone in the signed-in user's account (owner + admins + employees). */
export async function listAccountStaff(): Promise<StaffMember[]> {
  const supabase = await createClient();
  // Photos come from the account-scoped avatar helper (list_account_staff itself
  // doesn't return avatar_url, and RLS blocks reading teammates directly) — WEB-177.
  const [{ data, error }, { data: avatars }] = await Promise.all([
    supabase.rpc("list_account_staff"),
    supabase.rpc("account_staff_avatars"),
  ]);
  if (error) {
    console.error("[team] listAccountStaff failed:", error.message);
    return [];
  }
  const avatarById = new Map(
    ((avatars ?? []) as { id: string; avatar_url: string | null }[]).map((a) => [a.id, a.avatar_url ?? null]),
  );
  return ((data ?? []) as StaffMember[]).map((m) => ({ ...m, avatar_url: avatarById.get(m.id) ?? null }));
}

/** Active (not-completed) job count per staff member, keyed by member id (WEB-62).
 *  RLS scopes the jobs to the account, same as dashboard-stats. */
export async function getStaffActiveCounts(): Promise<Record<string, number>> {
  const supabase = await createClient();
  const { data } = await supabase.from("jobs").select("assigned_to, completed_at");
  const counts: Record<string, number> = {};
  for (const j of (data ?? []) as { assigned_to: string | null; completed_at: string | null }[]) {
    if (j.assigned_to && !j.completed_at) counts[j.assigned_to] = (counts[j.assigned_to] ?? 0) + 1;
  }
  return counts;
}

/**
 * Staff oversight presence (WEB-130) — keyed by member id. Derives each member's
 * "current job" = their most recent active (not-completed) assigned job. RLS scopes
 * the jobs to the account. Live presence (travelling/off) + GPS come mobile-side.
 */
export async function getStaffPresence(): Promise<Record<string, StaffPresence>> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("jobs")
    .select("id, assigned_to, customer_name, quote, official_quote, created_at")
    .not("assigned_to", "is", null)
    .is("completed_at", null)
    .order("created_at", { ascending: false });

  const presence: Record<string, StaffPresence> = {};
  for (const j of (data ?? []) as {
    id: string;
    assigned_to: string;
    customer_name: string | null;
    quote: { customer_name?: string | null } | null;
    official_quote: { customer_name?: string | null } | null;
    created_at: string | null;
  }[]) {
    if (presence[j.assigned_to]) continue; // ordered newest-first → first row = current job
    presence[j.assigned_to] = { currentJob: { id: j.id, customer: resolveCustomerName(j, "a job") } };
  }
  return presence;
}

/** Pending (unclaimed) staff invites for the account. Admin-only via RLS. */
export async function listStaffInvites(): Promise<StaffInvite[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("staff_invites")
    .select("id, email, role, created_at, expires_at")
    .is("claimed_at", null)
    .order("created_at", { ascending: false });
  if (error) {
    console.error("[team] listStaffInvites failed:", error.message);
    return [];
  }
  return (data ?? []) as StaffInvite[];
}
