"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth";

export type ContactInput = { name: string; phone: string; email: string; address: string; notes: string };

/** Append a contact activity event (WEB-243; best-effort, never blocks the write). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function logContactEvent(supabase: any, contactId: string, type: string, title: string) {
  try {
    await supabase.from("contact_events").insert({ contact_id: contactId, type, title });
  } catch {
    /* activity logging is non-critical */
  }
}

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
  const newId = (data as { id: string }).id;
  await logContactEvent(supabase, newId, "created", "Customer created");
  revalidatePath("/dashboard/customers");
  return { error: null, id: newId };
}

/**
 * Create an empty, editable customer and return its id (WEB-250) — the "Create A
 * New Customer" entry point. Mirrors createEmptyJob: lands on the editable detail
 * page (no form/modal); the user fills it in inline there.
 */
export async function createEmptyContact(): Promise<{ error: string | null; id?: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("contacts")
    .insert({ electrician_id: ctx.userId, name: "" })
    .select("id")
    .single();
  if (error) {
    console.error("[createEmptyContact] insert failed:", error.message);
    return { error: "Couldn't create the customer just now — please try again." };
  }
  const id = (data as { id: string }).id;
  await logContactEvent(supabase, id, "created", "Customer created");
  revalidatePath("/dashboard/customers");
  return { error: null, id };
}

/** Duplicate a customer (WEB-250) — a fresh contact copying the source's fields. */
export async function duplicateContact(contactId: string): Promise<{ error: string | null; id?: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  const { data: src } = await supabase
    .from("contacts")
    .select("name, email, phone, address, notes")
    .eq("id", contactId)
    .eq("electrician_id", ctx.userId)
    .maybeSingle();
  if (!src) return { error: "Customer not found." };
  const s = src as { name: string | null; email: string | null; phone: string | null; address: string | null; notes: string | null };
  const { data, error } = await supabase
    .from("contacts")
    .insert({
      electrician_id: ctx.userId,
      name: `${s.name?.trim() || "Customer"} (copy)`,
      email: s.email,
      phone: s.phone,
      address: s.address,
      notes: s.notes,
    })
    .select("id")
    .single();
  if (error) return { error: "Couldn't duplicate the customer." };
  const id = (data as { id: string }).id;
  await logContactEvent(supabase, id, "created", "Customer created (duplicate)");
  revalidatePath("/dashboard/customers");
  return { error: null, id };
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
  patch: Partial<{
    name: string;
    phone: string;
    email: string;
    address: string;
    notes: string;
    kind: string;
    companyName: string;
    phoneAlt: string;
    emailBilling: string;
    preferredContact: string;
    vatNumber: string;
    paymentTerms: string;
  }>,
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
  if (patch.kind !== undefined) next.kind = patch.kind === "business" ? "business" : "individual";
  if (patch.companyName !== undefined) next.company_name = patch.companyName.trim() || null;
  if (patch.phoneAlt !== undefined) next.phone_alt = patch.phoneAlt.trim() || null;
  if (patch.emailBilling !== undefined) next.email_billing = patch.emailBilling.trim() || null;
  if (patch.preferredContact !== undefined) next.preferred_contact = patch.preferredContact.trim() || null;
  if (patch.vatNumber !== undefined) next.vat_number = patch.vatNumber.trim() || null;
  if (patch.paymentTerms !== undefined) next.payment_terms = patch.paymentTerms.trim() || null;

  const cid = id.startsWith("c:") ? id.slice(2) : id;
  const supabase = await createClient();
  // Scope by account via RLS (account_root) — NOT electrician_id, which is too
  // narrow for team-/guest-created contacts. .select() lets us catch a 0-row
  // write (bad id / no access) instead of silently "saving" nothing (WEB-308).
  const { data: updated, error } = await supabase.from("contacts").update(next).eq("id", cid).select("id");
  if (error) return { error: error.message };
  if (!updated || updated.length === 0)
    return { error: "Couldn't save — this customer may have been removed, or you don't have access." };
  const changed = Object.keys(patch).filter((k) => patch[k as keyof typeof patch] !== undefined);
  await logContactEvent(supabase, cid, "updated", `Updated ${changed.join(", ")}`);
  revalidatePath(`/dashboard/customers/c:${cid}`);
  revalidatePath("/dashboard/customers");
  revalidatePath("/dashboard/jobs"); // WEB-254 — edits reach linked jobs/projects
  revalidatePath("/dashboard/projects");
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
  await logContactEvent(supabase, id, "owner", assignedTo ? "Owner assigned" : "Owner cleared");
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
  const { data, error } = await supabase
    .from("contacts")
    .delete()
    .eq("id", id)
    .eq("electrician_id", ctx.userId)
    .select("id");
  if (error) return { error: error.message };
  // A 0-row delete is a refusal (not this account's customer, or already gone), not a success.
  if (!data?.length) return { error: "Couldn't delete — this customer may have been removed, or you don't have access to it." };
  revalidatePath("/dashboard/customers");
  return { error: null };
}

/** Favourite / archive a customer (WEB-251) — row-menu standard actions. */
export async function setContactFavourite(id: string, favourite: boolean): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  const { error } = await supabase.from("contacts").update({ favourite }).eq("id", id).eq("electrician_id", ctx.userId);
  if (error) return { error: error.message };
  revalidatePath(`/dashboard/customers/c:${id}`);
  revalidatePath("/dashboard/customers");
  return { error: null };
}

export async function setContactArchived(id: string, archived: boolean): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  const { error } = await supabase.from("contacts").update({ archived }).eq("id", id).eq("electrician_id", ctx.userId);
  if (error) return { error: error.message };
  revalidatePath("/dashboard/customers");
  return { error: null };
}

/** Set a customer's tags / segments (WEB-245) — deduped + trimmed. */
export async function setContactTags(id: string, tags: string[]): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const clean = Array.from(new Set(tags.map((t) => t.trim()).filter(Boolean)));
  const supabase = await createClient();
  const { error } = await supabase
    .from("contacts")
    .update({ tags: clean, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("electrician_id", ctx.userId);
  if (error) return { error: error.message };
  revalidatePath(`/dashboard/customers/c:${id}`);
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
  await logContactEvent(supabase, primaryId, "merge", "Merged a duplicate in");
  revalidatePath("/dashboard/customers");
  revalidatePath(`/dashboard/customers/c:${primaryId}`);
  revalidatePath("/dashboard/jobs"); // WEB-254 — the dup's jobs moved to the primary
  return { error: null };
}

/** Add an authored note to a customer (WEB-243) — captures who + when (contact_notes). */
export async function addContactNote(contactId: string, body: string): Promise<{ ok: boolean; error?: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { ok: false, error: "Not signed in" };
  const text = body.trim();
  if (!text) return { ok: false, error: "Note is empty" };
  const supabase = await createClient();
  const { error } = await supabase.from("contact_notes").insert({ contact_id: contactId, author_id: ctx.userId, body: text });
  if (error) return { ok: false, error: "Couldn't save your note — please try again." };
  revalidatePath(`/dashboard/customers/c:${contactId}`);
  return { ok: true };
}

/** Delete your own authored note. */
export async function deleteContactNote(id: string, contactId: string): Promise<{ ok: boolean; error?: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { ok: false, error: "Not signed in" };
  const supabase = await createClient();
  const { error } = await supabase.from("contact_notes").delete().eq("id", id);
  if (error) return { ok: false, error: "Couldn't delete the note." };
  revalidatePath(`/dashboard/customers/c:${contactId}`);
  return { ok: true };
}
