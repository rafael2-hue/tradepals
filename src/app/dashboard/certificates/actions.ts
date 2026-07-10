"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import { callGeminiJSON } from "@/lib/gemini";
import { resolveCustomerName, resolveCustomerPhone, resolveCustomerEmail, type JobCustomerFields } from "@/lib/job-customer";
import type { CertEditFields, CertObservationInput, CertCircuitInput, CertStatus, CertType } from "@/lib/certificates-types";
import type { SpecialistTypeData } from "@/lib/specialist-certs";

/** Quick status toggle (WEB-175 row menu) — just the status column, no full save. */
export async function setCertificateStatus(id: string, status: CertStatus): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };
  const { error } = await supabase
    .from("eicr_certificates")
    .update({ status, completed_at: status === "completed" ? new Date().toISOString() : null })
    .eq("id", id)
    .eq("electrician_id", user.id);
  if (error) return { error: error.message };
  revalidatePath("/dashboard/certificates");
  revalidatePath("/dashboard");
  return { error: null };
}

/**
 * Save the editable header + observations of a certificate (WEB-61). Writes the
 * same `eicr_certificates` columns the app reads, so a web edit shows up in the
 * app. RLS + the explicit electrician_id filter scope the write to the owner.
 * The full circuit/inspection-schedule table, scan-import and PDF are follow-ups.
 */
export async function saveCertificate(id: string, f: CertEditFields): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const t = (v: string) => (v.trim() ? v.trim() : null);
  const completed = f.status === "completed";
  const observations = f.observations
    .filter((o) => o.code || o.description.trim())
    .map((o) => ({
      code: o.code || null,
      description: o.description.trim() || null,
      location: o.location.trim() || null,
      recommendation: o.recommendation.trim() || null,
    }));

  const circuits = f.circuits
    .filter((c) => c.circuitDesignation.trim() || c.circuitNumber != null)
    .map((c) => ({
      ...c,
      circuitDesignation: c.circuitDesignation.trim(),
      typeOfWiring: c.typeOfWiring.trim(),
      referenceMethod: c.referenceMethod.trim(),
      overcurrentDevice: c.overcurrentDevice.trim(),
      conductorSizeLive: c.conductorSizeLive.trim(),
      conductorSizeCpc: c.conductorSizeCpc.trim(),
      observations: c.observations.trim(),
    }));

  const { error } = await supabase
    .from("eicr_certificates")
    .update({
      status: completed ? "completed" : "in_progress",
      completed_at: completed ? new Date().toISOString() : null,
      certificate_number: t(f.certificate_number),
      certification_body: t(f.certification_body),
      overall_condition: t(f.overall_condition),
      client_name: t(f.client_name),
      client_address: t(f.client_address),
      client_phone: t(f.client_phone),
      client_email: t(f.client_email),
      installation_address: f.installation_address.trim(), // NOT NULL — keep as "" (mirror saveSpecialistCert)
      installation_description: t(f.installation_description),
      installation_occupier: t(f.installation_occupier),
      contractor_name: t(f.contractor_name),
      contractor_registration: t(f.contractor_registration),
      contractor_phone: t(f.contractor_phone),
      contractor_email: t(f.contractor_email),
      inspector_name: t(f.inspector_name),
      inspector_position: t(f.inspector_position),
      supply_type: t(f.supply_type),
      earthing_type: t(f.earthing_type),
      reason_for_inspection: t(f.reason_for_inspection),
      date_of_inspection: t(f.date_of_inspection),
      date_of_next_inspection: t(f.date_of_next_inspection),
      overall_comments: t(f.overall_comments),
      observations,
      circuits,
    })
    .eq("id", id)
    .eq("electrician_id", user.id);
  if (error) return { error: error.message };

  revalidatePath(`/dashboard/certificates/${id}`);
  revalidatePath("/dashboard/certificates");
  revalidatePath("/dashboard");
  return { error: null };
}

/**
 * WEB-298 — create a blank certificate of any type on web and return its id so the
 * caller can open its editor. `installation_address` is NOT NULL, so seed it empty.
 */
export async function createEmptyCertificate(type: CertType): Promise<{ id?: string; error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };
  const { data, error } = await supabase
    .from("eicr_certificates")
    .insert({ electrician_id: user.id, certificate_type: type, status: "in_progress", installation_address: "", type_data: {} })
    .select("id")
    .single();
  if (error) return { error: error.message };
  revalidatePath("/dashboard/certificates");
  return { id: data.id as string, error: null };
}

/** The header + type_data a specialist certificate editor writes (WEB-298). */
export type SpecialistCertFields = {
  status: string;
  certificate_number: string;
  client_name: string;
  client_address: string;
  client_phone: string;
  client_email: string;
  installation_address: string;
  installation_description: string;
  installation_occupier: string;
  contractor_name: string;
  contractor_registration: string;
  contractor_phone: string;
  contractor_email: string;
  inspector_name: string;
  inspector_position: string;
  date_of_inspection: string;
  date_of_next_inspection: string;
  overall_comments: string;
  type_data: SpecialistTypeData;
};

/**
 * WEB-298 — save a specialist certificate: the shared header columns (so the list +
 * PDF read them like any cert) plus the type-specific payload in `type_data`.
 */
export async function saveSpecialistCert(id: string, f: SpecialistCertFields): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const t = (v: string) => (v.trim() ? v.trim() : null);
  const completed = f.status === "completed";
  const { data, error } = await supabase
    .from("eicr_certificates")
    .update({
      status: completed ? "completed" : "in_progress",
      completed_at: completed ? new Date().toISOString() : null,
      certificate_number: t(f.certificate_number),
      client_name: t(f.client_name),
      client_address: t(f.client_address),
      client_phone: t(f.client_phone),
      client_email: t(f.client_email),
      installation_address: f.installation_address.trim(), // NOT NULL — keep as ""
      installation_description: t(f.installation_description),
      installation_occupier: t(f.installation_occupier),
      contractor_name: t(f.contractor_name),
      contractor_registration: t(f.contractor_registration),
      contractor_phone: t(f.contractor_phone),
      contractor_email: t(f.contractor_email),
      inspector_name: t(f.inspector_name),
      inspector_position: t(f.inspector_position),
      date_of_inspection: t(f.date_of_inspection),
      date_of_next_inspection: t(f.date_of_next_inspection),
      overall_comments: t(f.overall_comments),
      type_data: f.type_data ?? {},
    })
    .eq("id", id)
    .eq("electrician_id", user.id)
    .select("id");
  if (error) return { error: error.message };
  if (!data || data.length === 0) return { error: "Couldn't save — not found or no access." };

  revalidatePath(`/dashboard/certificates/${id}`);
  revalidatePath("/dashboard/certificates");
  revalidatePath("/dashboard");
  return { error: null };
}

/** A linked job's shape for the customer-snapshot pull (WEB-351). */
type CertJobLink = {
  id: string;
  project_id: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  customer_email: string | null;
  quote: { customer_name?: string | null; customer_phone?: string | null; customer_email?: string | null; customer_address?: string | null } | null;
  official_quote: { customer_name?: string | null; customer_phone?: string | null; customer_email?: string | null; customer_address?: string | null } | null;
};

/**
 * WEB-351 — link a certificate to a job/customer from the cert editor and pull the
 * customer snapshot onto the cert. Sets `eicr_certificates.job_id`, derives
 * `project_id` from the job, and auto-fills client_name / client_phone / client_email /
 * client_address + installation_address from the job's resolved customer (the contact
 * is the source of truth via resolveCustomer*, matching WEB-253/263 for jobs & quotes).
 *
 * Additive & idempotent — only writes a field when the job actually has a value for it,
 * so it NEVER blanks a field the mobile app populated (eicr_certificates is shared with
 * the app). Re-linking simply re-pulls the current customer snapshot.
 */
export async function linkCertToCustomer(certId: string, jobId: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };
  if (!jobId) return { error: "Choose a job to link." };

  // RLS scopes the read to the caller's account; derive project + customer snapshot.
  const { data: job, error: jobErr } = await supabase
    .from("jobs")
    .select("id, project_id, customer_name, customer_phone, customer_email, quote, official_quote")
    .eq("id", jobId)
    .maybeSingle();
  if (jobErr) return { error: jobErr.message };
  if (!job) return { error: "That job wasn't found." };

  const j = job as unknown as CertJobLink;
  const active = j.official_quote ?? j.quote;
  const address = active?.customer_address?.trim() || null;
  const name = resolveCustomerName(j as unknown as JobCustomerFields, "");
  const phone = resolveCustomerPhone(j as unknown as JobCustomerFields);
  const email = resolveCustomerEmail(j as unknown as JobCustomerFields);

  const patch: Record<string, string> = { job_id: jobId };
  if (j.project_id) patch.project_id = j.project_id; // additive — never clears an existing project link
  if (name) patch.client_name = name;
  if (phone) patch.client_phone = phone;
  if (email) patch.client_email = email;
  if (address) {
    patch.client_address = address;
    patch.installation_address = address;
  }

  const { data, error } = await supabase
    .from("eicr_certificates")
    .update(patch)
    .eq("id", certId)
    .eq("electrician_id", user.id)
    .select("id");
  if (error) return { error: error.message };
  if (!data || data.length === 0) return { error: "Couldn't link — not found or no access." };

  revalidatePath(`/dashboard/certificates/${certId}`);
  revalidatePath("/dashboard/certificates");
  revalidatePath(`/dashboard/jobs/${jobId}`);
  revalidatePath("/dashboard/jobs");
  revalidatePath("/dashboard/projects"); // a job's cert links surface on its project
  return { error: null };
}

/**
 * WEB-351 — detach a certificate from its job. Mirrors unlinkCertFromJob: clears only
 * `job_id` and keeps the pulled client snapshot + any project link (never blanks the
 * app-populated fields).
 */
export async function unlinkCertFromCustomer(certId: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };

  const { data: current } = await supabase
    .from("eicr_certificates")
    .select("job_id")
    .eq("id", certId)
    .eq("electrician_id", user.id)
    .maybeSingle();

  const { data, error } = await supabase
    .from("eicr_certificates")
    .update({ job_id: null })
    .eq("id", certId)
    .eq("electrician_id", user.id)
    .select("id");
  if (error) return { error: error.message };
  if (!data || data.length === 0) return { error: "Couldn't unlink — not found or no access." };

  const prevJobId = (current as { job_id: string | null } | null)?.job_id ?? null;
  revalidatePath(`/dashboard/certificates/${certId}`);
  revalidatePath("/dashboard/certificates");
  if (prevJobId) revalidatePath(`/dashboard/jobs/${prevJobId}`);
  revalidatePath("/dashboard/jobs");
  revalidatePath("/dashboard/projects");
  return { error: null };
}

/**
 * Scan-import (WEB-61): extract certificate fields from an uploaded image via the
 * Gemini proxy (multimodal) and return them to prefill the editor. Web-only — no
 * dependency on the app's blueprint/template system; the electrician reviews +
 * saves with saveCertificate.
 */
export async function extractCertFromImage(
  imageBase64: string,
  imageMime: string,
): Promise<{ ok: true; fields: Partial<CertEditFields> } | { ok: false; error: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { ok: false, error: "Not signed in" };
  if (!imageBase64) return { ok: false, error: "Choose an image to scan." };

  const prompt = [
    "Extract the fields from this UK electrical certificate (EICR/EIC/MEIWC) image.",
    "Return ONLY a JSON object (no markdown) with any of these keys you can read; OMIT keys you can't:",
    '{"certificate_number": string, "certification_body": string, "overall_condition": "satisfactory"|"unsatisfactory", "client_name": string, "client_address": string, "installation_address": string, "installation_description": string, "contractor_name": string, "contractor_registration": string, "inspector_name": string, "supply_type": string, "earthing_type": string, "date_of_inspection": "YYYY-MM-DD", "date_of_next_inspection": "YYYY-MM-DD", "overall_comments": string, "observations": [{"code": "C1"|"C2"|"C3"|"FI", "description": string, "location": string, "recommendation": string}], "circuits": [{"circuitNumber": number, "circuitDesignation": string, "typeOfWiring": string, "overcurrentDevice": string, "overcurrentRating": number, "zs": number, "insulationResistanceLN": number, "rcdTripTime": number, "polarity": boolean}]}',
  ].join("\n");

  let parsed: Record<string, unknown>;
  try {
    parsed = await callGeminiJSON({ prompt, imageBase64, imageMime });
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Scan failed." };
  }

  const str = (k: string) => (typeof parsed[k] === "string" && (parsed[k] as string).trim() ? (parsed[k] as string).trim() : undefined);
  const num = (v: unknown) => (v == null || v === "" ? undefined : Number(v));
  const fields: Partial<CertEditFields> = {};
  for (const k of [
    "certificate_number",
    "certification_body",
    "overall_condition",
    "client_name",
    "client_address",
    "installation_address",
    "installation_description",
    "contractor_name",
    "contractor_registration",
    "inspector_name",
    "supply_type",
    "earthing_type",
    "date_of_inspection",
    "date_of_next_inspection",
    "overall_comments",
  ] as const) {
    const v = str(k);
    if (v !== undefined) (fields as Record<string, unknown>)[k] = v;
  }
  if (Array.isArray(parsed.observations)) {
    fields.observations = (parsed.observations as Record<string, unknown>[]).map((o): CertObservationInput => ({
      code: String(o.code ?? ""),
      description: String(o.description ?? ""),
      location: String(o.location ?? ""),
      recommendation: String(o.recommendation ?? ""),
    }));
  }
  if (Array.isArray(parsed.circuits)) {
    fields.circuits = (parsed.circuits as Record<string, unknown>[]).map((c): CertCircuitInput => ({
      circuitNumber: num(c.circuitNumber),
      circuitDesignation: String(c.circuitDesignation ?? ""),
      typeOfWiring: String(c.typeOfWiring ?? ""),
      referenceMethod: String(c.referenceMethod ?? ""),
      overcurrentDevice: String(c.overcurrentDevice ?? ""),
      overcurrentRating: num(c.overcurrentRating),
      conductorSizeLive: String(c.conductorSizeLive ?? ""),
      conductorSizeCpc: String(c.conductorSizeCpc ?? ""),
      rcdPresent: Boolean(c.rcdPresent),
      rcdRating: num(c.rcdRating),
      rcdTripTime: num(c.rcdTripTime),
      continuityR1R2: num(c.continuityR1R2),
      continuityR2: num(c.continuityR2),
      insulationResistanceLN: num(c.insulationResistanceLN),
      insulationResistanceLPE: num(c.insulationResistanceLPE),
      zs: num(c.zs),
      ipf: num(c.ipf),
      polarity: Boolean(c.polarity),
      observations: String(c.observations ?? ""),
    }));
  }
  return { ok: true, fields };
}

/**
 * "My Templates" (WEB-61) — manage the app's cert_templates blueprints. Create a
 * blueprint by scanning a blank form (upload to the cert-templates bucket +
 * insert the blueprint row + best-effort extract-cert-fields to build the
 * fillable schema), rename, and delete. Compatible with the app's SPT-343 model;
 * filling an instance stays in the app for now.
 */
export async function createBlueprintFromImage(
  base64: string,
  mime: string,
  name: string,
): Promise<{ error: string | null; id?: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  if (!deriveAccess(ctx).can("cert_templates")) return { error: "You don't have permission to manage certificate templates." }; // WEB-276
  if (!base64) return { error: "Choose an image to scan." };
  const supabase = await createClient();
  const id = crypto.randomUUID();
  const ext = mime.includes("png") ? "png" : "jpg";
  const path = `${ctx.userId}/${id}/page_000.${ext}`;
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));

  const { error: upErr } = await supabase.storage
    .from("cert-templates")
    .upload(path, bytes, { contentType: mime || "image/jpeg", upsert: false });
  if (upErr) return { error: upErr.message };

  const { error: insErr } = await supabase.from("cert_templates").insert({
    id,
    electrician_id: ctx.userId,
    name: name.trim() || "Untitled template",
    source_path: path,
    source_paths: [path],
    source_kind: "image",
    fields: { fields: [], tables: [] },
  });
  if (insErr) return { error: insErr.message };

  // Best-effort: build the fillable-field schema from the scan (retryable later).
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
    const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.SUPABASE_ANON_KEY;
    if (session?.access_token && url && anon) {
      await fetch(`${url}/functions/v1/extract-cert-fields`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: anon, Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ electrician_id: ctx.userId, template_id: id, source_path: path }),
      });
    }
  } catch {
    /* schema can be rebuilt later; the blueprint row is already saved */
  }

  revalidatePath("/dashboard/certificates/templates");
  return { error: null, id };
}

export async function renameBlueprint(id: string, name: string): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  if (!deriveAccess(ctx).can("cert_templates")) return { error: "You don't have permission to manage certificate templates." }; // WEB-276
  if (!name.trim()) return { error: "Name is required." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("cert_templates")
    .update({ name: name.trim() })
    .eq("id", id)
    .eq("electrician_id", ctx.userId);
  if (error) return { error: error.message };
  revalidatePath("/dashboard/certificates/templates");
  return { error: null };
}

export async function deleteBlueprint(id: string): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  if (!deriveAccess(ctx).can("cert_templates")) return { error: "You don't have permission to manage certificate templates." }; // WEB-276
  const supabase = await createClient();
  const { error } = await supabase
    .from("cert_templates")
    .delete()
    .eq("id", id)
    .eq("electrician_id", ctx.userId)
    .is("template_id", null);
  if (error) return { error: error.message };
  revalidatePath("/dashboard/certificates/templates");
  return { error: null };
}
