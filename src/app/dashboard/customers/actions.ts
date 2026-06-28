"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth";

export type ContactInput = { name: string; phone: string; email: string; address: string; notes: string };

/**
 * Customers CRM writes (WEB-50) on the electrician-owned `contacts` table
 * (SPT-448). RLS scopes every row to the account; the explicit electrician_id
 * filter is defence-in-depth. jobs.contact_id links a job to a contact.
 */
export async function createContact(input: ContactInput): Promise<{ error: string | null; id?: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  if (!input.name.trim()) return { error: "Name is required." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("contacts")
    .insert({
      electrician_id: ctx.userId,
      name: input.name.trim(),
      phone: input.phone.trim() || null,
      email: input.email.trim() || null,
      address: input.address.trim() || null,
      notes: input.notes.trim() || null,
    })
    .select("id")
    .single();
  if (error) {
    console.error("[createContact] insert failed:", error.message);
    return { error: "Couldn't save the customer just now — please try again." };
  }
  revalidatePath("/dashboard/customers");
  return { error: null, id: (data as { id: string }).id };
}

export async function updateContact(id: string, input: ContactInput): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  if (!input.name.trim()) return { error: "Name is required." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("contacts")
    .update({
      name: input.name.trim(),
      phone: input.phone.trim() || null,
      email: input.email.trim() || null,
      address: input.address.trim() || null,
      notes: input.notes.trim() || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("electrician_id", ctx.userId);
  if (error) return { error: error.message };
  revalidatePath(`/dashboard/customers/c:${id}`);
  revalidatePath("/dashboard/customers");
  return { error: null };
}

/** Inline single/partial-field edit on the customer detail (WEB-242). */
export async function updateContactFields(
  id: string,
  patch: Partial<{ name: string; phone: string; email: string; address: string; notes: string }>,
): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  if (patch.name !== undefined && !patch.name.trim()) return { error: "Name is required." };

  const next: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.name !== undefined) next.name = patch.name.trim();
  if (patch.phone !== undefined) next.phone = patch.phone.trim() || null;
  if (patch.email !== undefined) next.email = patch.email.trim() || null;
  if (patch.address !== undefined) next.address = patch.address.trim() || null;
  if (patch.notes !== undefined) next.notes = patch.notes.trim() || null;

  const supabase = await createClient();
  const { error } = await supabase.from("contacts").update(next).eq("id", id).eq("electrician_id", ctx.userId);
  if (error) return { error: error.message };
  revalidatePath(`/dashboard/customers/c:${id}`);
  revalidatePath("/dashboard/customers");
  return { error: null };
}

/** Assign an owner to a customer (WEB-242) — a staff member, or null to clear. */
export async function assignContact(id: string, assignedTo: string | null): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("contacts")
    .update({ assigned_to: assignedTo, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("electrician_id", ctx.userId);
  if (error) return { error: error.message };
  revalidatePath(`/dashboard/customers/c:${id}`);
  revalidatePath("/dashboard/customers");
  return { error: null };
}

export async function deleteContact(id: string): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  // Unlink jobs first so we don't trip the FK; the jobs keep their denormalised fields.
  await supabase.from("jobs").update({ contact_id: null }).eq("contact_id", id).eq("electrician_id", ctx.userId);
  const { error } = await supabase.from("contacts").delete().eq("id", id).eq("electrician_id", ctx.userId);
  if (error) return { error: error.message };
  revalidatePath("/dashboard/customers");
  return { error: null };
}

/** Merge `dupId` into `primaryId`: move the duplicate's linked jobs, backfill any
 *  fields the primary is missing, then delete the duplicate (WEB-50). */
export async function mergeContacts(primaryId: string, dupId: string): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  if (primaryId === dupId) return { error: "Pick a different customer to merge in." };
  const supabase = await createClient();

  const { error: jErr } = await supabase
    .from("jobs")
    .update({ contact_id: primaryId })
    .eq("contact_id", dupId)
    .eq("electrician_id", ctx.userId);
  if (jErr) return { error: jErr.message };

  const { data: both } = await supabase
    .from("contacts")
    .select("id, email, phone, address, notes")
    .in("id", [primaryId, dupId])
    .eq("electrician_id", ctx.userId);
  const rows = (both ?? []) as { id: string; email: string | null; phone: string | null; address: string | null; notes: string | null }[];
  const primary = rows.find((r) => r.id === primaryId);
  const dup = rows.find((r) => r.id === dupId);
  if (primary && dup) {
    const patch: Record<string, unknown> = {};
    if (!primary.email && dup.email) patch.email = dup.email;
    if (!primary.phone && dup.phone) patch.phone = dup.phone;
    if (!primary.address && dup.address) patch.address = dup.address;
    if (!primary.notes && dup.notes) patch.notes = dup.notes;
    if (Object.keys(patch).length) {
      await supabase.from("contacts").update(patch).eq("id", primaryId).eq("electrician_id", ctx.userId);
    }
  }

  const { error: dErr } = await supabase.from("contacts").delete().eq("id", dupId).eq("electrician_id", ctx.userId);
  if (dErr) return { error: dErr.message };
  revalidatePath("/dashboard/customers");
  revalidatePath(`/dashboard/customers/c:${primaryId}`);
  return { error: null };
}
