"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import type { StaffCapability } from "@/lib/team-types";

/**
 * Team writes (WEB-35). Every mutation reuses the app's server-guarded path —
 * the `send-staff-invite` edge fn and `set_staff_permission` RPC both verify
 * the caller is an account admin server-side — so a permission toggled here
 * takes effect for that employee on both web and app immediately.
 */

/** Invite a worker by email. The edge fn verifies the caller is an admin. */
export async function inviteStaff(
  email: string,
  role: "admin" | "employee",
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const clean = email.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clean)) return { error: "Enter a valid email" };

  const { error } = await supabase.functions.invoke("send-staff-invite", {
    body: { email: clean, role },
  });
  if (error) return { error: "Couldn't send the invite. Check the email and try again." };

  revalidatePath("/dashboard/team");
  return { error: null };
}

/**
 * Cancel an unclaimed invite. The RLS delete policy (migration 048) already
 * scopes this to `is_account_admin(auth.uid())` + same account + unclaimed, so
 * that stays the real boundary. WEB-340 adds a server-side admin check on top
 * so this refuses non-admins explicitly — matching the server-guarded
 * remove_staff / set_staff_role RPCs beside it, rather than trusting RLS alone.
 * `isAdmin` (owner|admin) mirrors the policy's `is_account_admin` exactly, so
 * no legitimate admin is ever blocked.
 */
export async function cancelStaffInvite(inviteId: string): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  if (!deriveAccess(ctx).isAdmin)
    return { error: "You don't have permission to cancel invites." };

  const supabase = await createClient();
  const { error } = await supabase.from("staff_invites").delete().eq("id", inviteId);
  if (error) return { error: error.message };

  revalidatePath("/dashboard/team");
  return { error: null };
}

/** Re-send a pending invite's email (WEB-239) — re-invokes the send-staff-invite edge fn. */
export async function resendStaffInvite(
  email: string,
  role: "admin" | "employee",
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const { error } = await supabase.functions.invoke("send-staff-invite", {
    body: { email: email.trim().toLowerCase(), role },
  });
  if (error) return { error: "Couldn't resend the invite. Try again." };

  revalidatePath("/dashboard/team");
  return { error: null };
}

/**
 * Remove a staff member from the account (WEB-239). Uses the server-guarded
 * `remove_staff` RPC — verifies the caller is an owner/admin, refuses to remove
 * the owner or yourself, and detaches the member from the account.
 */
export async function removeStaff(staffId: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_staff", { p_staff_id: staffId });
  if (error) return { error: error.message };

  revalidatePath("/dashboard/team");
  return { error: null };
}

/** Grant/revoke one capability for an employee (server verifies admin + target). */
export async function setStaffPermission(
  staffId: string,
  key: StaffCapability,
  value: boolean,
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_staff_permission", {
    p_staff_id: staffId,
    p_key: key,
    p_value: value,
  });
  if (error) return { error: error.message };

  revalidatePath("/dashboard/team");
  return { error: null };
}

/**
 * Promote/demote a member between admin and employee (WEB-62). Uses the
 * server-guarded `set_staff_role` RPC (SPT-447) — it verifies the caller is an
 * account owner/admin server-side, so we never touch `account_role` directly.
 */
export async function setStaffRole(
  staffId: string,
  role: "admin" | "employee",
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_staff_role", { p_staff_id: staffId, p_role: role });
  if (error) return { error: error.message };

  revalidatePath("/dashboard/team");
  return { error: null };
}
