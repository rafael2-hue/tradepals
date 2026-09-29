"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import { callGeminiJSON } from "@/lib/gemini";
import { resolveCustomerName, resolveCustomerPhone, resolveCustomerEmail, type JobCustomerFields } from "@/lib/job-customer";
import { CERT_TYPE_META, newCertReference, SUPPLY_PARTICULAR_KEYS, type CertEditFields, type CertObservationInput, type CertCircuitInput, type CertStatus, type CertType } from "@/lib/certificates-types";
import { specialistSpec, type SpecialistTypeData, type SpecialistCertType } from "@/lib/specialist-certs";
import { trackServer } from "@/lib/analytics/server";

/** WEB-407 — fetch the cert type and fire certificate_completed for a just-completed cert. */
async function trackCertCompleted(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  id: string,
): Promise<void> {
  const { data: cert } = await supabase.from("eicr_certificates").select("certificate_type").eq("id", id).maybeSingle();
  await trackServer(userId, "certificate_completed", {
    cert_type: (cert as { certificate_type?: string | null } | null)?.certificate_type ?? undefined,
  });
}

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
  if (status === "completed") await trackCertCompleted(supabase, user.id, id);
  revalidatePath("/dashboard/certificates");
  revalidatePath("/dashboard");
  return { error: null };
}

/**
 * Delete a certificate (WEB-370) — the certs list had no delete path at all. Scoped
 * to the owner by the explicit `electrician_id` filter (+ RLS), mirroring the other
 * cert writes; `.select` confirms a row was actually removed so the UI can surface a
 * not-found/no-access miss instead of silently succeeding.
 */
export async function deleteCertificate(id: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in" };
  const { data, error } = await supabase
    .from("eicr_certificates")
    .delete()
    .eq("id", id)
    .eq("electrician_id", user.id)
    .select("id");
  if (error) return { error: error.message };
  if (!data || data.length === 0) return { error: "Couldn't delete — not found or no access." };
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
      ocpdType: c.ocpdType.trim(),
      rcdButton: c.rcdButton.trim(),
      afddButton: c.afddButton.trim(),
      observations: c.observations.trim(),
    }));

  // WEB-429 — supply particulars go into type_data.supply (jsonb, no new column).
  // Merge onto the row's existing type_data so sibling keys (specialist details) survive.
  const { data: cur } = await supabase
    .from("eicr_certificates")
    .select("type_data")
    .eq("id", id)
    .maybeSingle();
  const existingTypeData =
    cur && typeof (cur as { type_data?: unknown }).type_data === "object" && (cur as { type_data?: unknown }).type_data
      ? ((cur as { type_data: Record<string, unknown> }).type_data)
      : {};
  const supply = Object.fromEntries(SUPPLY_PARTICULAR_KEYS.map((k) => [k, f[k].trim() || null]));

  const { error } = await supabase
    .from("eicr_certificates")
    .update({
      status: completed ? "completed" : "in_progress",
      completed_at: completed ? new Date().toISOString() : null,
      type_data: { ...existingTypeData, supply },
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
  if (completed) await trackCertCompleted(supabase, user.id, id);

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
  // WEB-435 — stamp a readable reference at creation: {TYPE}-{YYYY}-{4 random digits}
  // (e.g. EICR-2026-4821). This runs on the server, so new Date()/Math.random() are fine.
  const reference = newCertReference(type);
  const { data, error } = await supabase
    .from("eicr_certificates")
    .insert({
      electrician_id: user.id,
      certificate_type: type,
      status: "in_progress",
      installation_address: "",
      certificate_number: reference,
      type_data: {},
    })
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
  if (completed) await trackCertCompleted(supabase, user.id, id);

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

/** Shared parse of a Gemini cert-extraction payload → the editable field subset.
 *  Private helper (not a server action) reused by the scan + voice/AI autofill. */
function parseCertEditFields(parsed: Record<string, unknown>): Partial<CertEditFields> {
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
      ocpdType: String(c.ocpdType ?? ""),
      breakingCapacity: num(c.breakingCapacity),
      maxZsPermitted: num(c.maxZsPermitted),
      ringLine: num(c.ringLine),
      ringNeutral: num(c.ringNeutral),
      ringCpc: num(c.ringCpc),
      testVoltage: num(c.testVoltage),
      rcdButton: String(c.rcdButton ?? ""),
      afddButton: String(c.afddButton ?? ""),
      polarity: Boolean(c.polarity),
      observations: String(c.observations ?? ""),
    }));
  }
  return fields;
}

/**
 * Multimodal cert autofill (WEB-369) — fill an EICR/EIC/MEIWC from a spoken/typed
 * description AND/OR a photo (paper cert, consumer-unit board, circuit labels) via
 * the Gemini proxy. Returns a partial CertEditFields to merge into the editor. The
 * generalised form of the old image-only scan; extractCertFromImage delegates here.
 */
export async function autofillCertificate(input: {
  text?: string;
  audioBase64?: string;
  audioMime?: string;
  imageBase64?: string;
  imageMime?: string;
  images?: { base64: string; mime?: string }[]; // WEB-428 — multi-photo capture
}): Promise<{ ok: true; fields: Partial<CertEditFields> } | { ok: false; error: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { ok: false, error: "Not signed in" };
  const imageCount = (input.imageBase64 ? 1 : 0) + (input.images?.length ?? 0);
  if (!input.text?.trim() && !input.audioBase64 && imageCount === 0) {
    return { ok: false, error: "Record a description, type it, or photograph the cert / board first." };
  }

  const prompt = [
    "Extract the fields of a UK electrical certificate (EICR/EIC/MEIWC) from the sources below.",
    input.text?.trim() ? `Spoken/typed details: ${input.text.trim()}` : null,
    input.audioBase64 ? "Details are in the attached audio — transcribe it." : null,
    imageCount > 0
      ? `Details are in the ${imageCount} attached photo(s) of a paper certificate / consumer-unit board / circuit labels / equipment — read every photo and combine them.`
      : null,
    "For the Schedule of Test Results, output ONE 'circuits' row per circuit / way on the consumer unit or circuit chart, in circuit-number order — read the board, the circuit labels and any paper schedule, and fill every column you can; omit only values you genuinely can't determine.",
    "Return ONLY a JSON object (no markdown) with any of these keys you can determine; OMIT keys you can't:",
    '{"certificate_number": string, "certification_body": string, "overall_condition": "satisfactory"|"unsatisfactory", "client_name": string, "client_address": string, "installation_address": string, "installation_description": string, "contractor_name": string, "contractor_registration": string, "inspector_name": string, "supply_type": string, "earthing_type": string, "date_of_inspection": "YYYY-MM-DD", "date_of_next_inspection": "YYYY-MM-DD", "overall_comments": string, "observations": [{"code": "C1"|"C2"|"C3"|"FI", "description": string, "location": string, "recommendation": string}], "circuits": [{"circuitNumber": number, "circuitDesignation": string, "overcurrentDevice": string (protective device BS EN no.), "ocpdType": string (B/C/D), "overcurrentRating": number (amps), "breakingCapacity": number (kA), "rcdPresent": boolean, "rcdRating": number (mA), "maxZsPermitted": number (ohms), "referenceMethod": string, "conductorSizeLive": string (mm2), "conductorSizeCpc": string (mm2), "ringLine": number, "ringNeutral": number, "ringCpc": number, "continuityR1R2": number, "continuityR2": number, "testVoltage": number (volts), "insulationResistanceLN": number (Mohms, live-live), "insulationResistanceLPE": number (Mohms, live-earth), "polarity": boolean, "zs": number (ohms, measured), "rcdTripTime": number (ms), "rcdButton": string, "afddButton": string, "observations": string}]}',
  ]
    .filter(Boolean)
    .join("\n");

  let parsed: Record<string, unknown>;
  try {
    parsed = await callGeminiJSON({
      prompt,
      audioBase64: input.audioBase64,
      audioMime: input.audioMime,
      imageBase64: input.imageBase64,
      imageMime: input.imageMime,
      images: input.images,
    });
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Autofill failed." };
  }
  return { ok: true, fields: parseCertEditFields(parsed) };
}

/**
 * Scan-import (WEB-61): extract certificate fields from an uploaded image. Kept as
 * the in-editor Scan button's entry point; delegates to the multimodal autofill.
 */
export async function extractCertFromImage(
  imageBase64: string,
  imageMime: string,
): Promise<{ ok: true; fields: Partial<CertEditFields> } | { ok: false; error: string }> {
  if (!imageBase64) return { ok: false, error: "Choose an image to scan." };
  return autofillCertificate({ imageBase64, imageMime });
}

/**
 * Specialist-cert autofill (WEB-369) — PAT / fire alarm / emergency lighting / EV
 * charger etc. Fills the shared header fields + the spec-driven detail fields and
 * repeating tables from a spoken/typed description AND/OR a photo. The spec tells
 * Gemini exactly which keys/columns to return so it round-trips into type_data.
 */
export async function autofillSpecialistCert(input: {
  type: SpecialistCertType;
  text?: string;
  audioBase64?: string;
  audioMime?: string;
  imageBase64?: string;
  imageMime?: string;
  images?: { base64: string; mime?: string }[]; // WEB-428 — multi-photo capture
}): Promise<
  | {
      ok: true;
      header: Record<string, string>;
      details: Record<string, string>;
      tables: Record<string, Array<Record<string, string>>>;
    }
  | { ok: false; error: string }
> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { ok: false, error: "Not signed in" };
  const imageCount = (input.imageBase64 ? 1 : 0) + (input.images?.length ?? 0);
  if (!input.text?.trim() && !input.audioBase64 && imageCount === 0) {
    return { ok: false, error: "Record a description, type it, or photograph the cert / label first." };
  }
  const spec = specialistSpec(input.type);
  const meta = CERT_TYPE_META[input.type];

  const headerKeys = [
    "client_name",
    "client_address",
    "client_phone",
    "client_email",
    "installation_address",
    "installation_description",
    "installation_occupier",
    "contractor_name",
    "contractor_registration",
    "inspector_name",
    "inspector_position",
    "certificate_number",
    "date_of_inspection",
    "date_of_next_inspection",
  ];
  const detailShape = spec.details
    .map((d) => `"${d.key}": string${d.options ? ` (one of: ${d.options.join(", ")})` : ""} — ${d.label}`)
    .join(", ");
  const tableShape = spec.tables
    .map((t) => `"${t.key}": array of rows, each {${t.columns.map((c) => `"${c.key}": string`).join(", ")}} (${t.label})`)
    .join("; ");

  const prompt = [
    `You are helping a UK electrician fill a "${meta.full}".`,
    input.text?.trim() ? `Spoken/typed details: ${input.text.trim()}` : null,
    input.audioBase64 ? "Details are in the attached audio — transcribe it." : null,
    imageCount > 0
      ? `Details are in the ${imageCount} attached photo(s) (existing cert, panel/zone chart, appliance labels, rating plates, equipment) — read every photo and use the cert's table titles to populate the schedule rows.`
      : null,
    `Return ONLY a JSON object (no markdown): {"header": {...}, "details": {...}, "tables": {...}}.`,
    `header keys (include only those you can determine): ${headerKeys.join(", ")}. Dates as YYYY-MM-DD.`,
    detailShape ? `details keys: ${detailShape}.` : `details: {} (none).`,
    tableShape ? `tables: ${tableShape}.` : `tables: {} (none).`,
    "Omit anything you can't determine; never invent values.",
  ]
    .filter(Boolean)
    .join("\n");

  let parsed: Record<string, unknown>;
  try {
    parsed = await callGeminiJSON({
      prompt,
      audioBase64: input.audioBase64,
      audioMime: input.audioMime,
      imageBase64: input.imageBase64,
      imageMime: input.imageMime,
      images: input.images,
    });
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Autofill failed." };
  }

  const strMap = (v: unknown): Record<string, string> => {
    const out: Record<string, string> = {};
    if (v && typeof v === "object" && !Array.isArray(v)) {
      for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
        if (val == null) continue;
        const s = String(val).trim();
        if (s) out[k] = s;
      }
    }
    return out;
  };

  const header = strMap(parsed.header);
  const details = strMap(parsed.details);
  const tables: Record<string, Array<Record<string, string>>> = {};
  const rawTables = parsed.tables;
  if (rawTables && typeof rawTables === "object" && !Array.isArray(rawTables)) {
    for (const t of spec.tables) {
      const rows = (rawTables as Record<string, unknown>)[t.key];
      if (Array.isArray(rows)) {
        tables[t.key] = rows
          .map((r) => strMap(r))
          .filter((r) => Object.keys(r).length > 0);
      }
    }
  }

  return { ok: true, header, details, tables };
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
