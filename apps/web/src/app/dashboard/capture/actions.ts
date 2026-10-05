"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import { callGeminiJSON } from "@/lib/gemini";
import { rateLimit } from "@/lib/rate-limit";
import { checkCertificateAllowance, friendlyAllowanceError } from "@/lib/billing";
import { CERT_HEADER_JSON_FIELDS, CIRCUIT_ROW_JSON_SHAPE, parseCertEditFields } from "@/lib/cert-extract";
import { CERT_TYPE_META, newCertReference, type CertEditFields } from "@/lib/certificates-types";
import {
  CAPTURE_MAX_PHOTOS,
  isCaptureCertType,
  parseCaptureChecks,
  type CaptureCertType,
  type CaptureResult,
} from "@/lib/capture";
import { linkCertToCustomer, saveCertificate } from "@/app/dashboard/certificates/actions";

/**
 * Capture (the photo → certificate flow). Two actions:
 *
 *   readCapturePhotos  — every photo in ONE Gemini turn, so the board, the circuit
 *                        chart and the test sheet are cross-referenced into one
 *                        certificate. Returns the fields AND the values the model
 *                        flagged as unsure, which the review surfaces for checking.
 *   completeCapture    — the electrician has checked every section: create the
 *                        certificate, link it to the job (which pulls the customer
 *                        snapshot, WEB-351), and save what they approved.
 *
 * Nothing is written until completeCapture — reading is side-effect free.
 */

type ReadInput = {
  certType: CaptureCertType;
  images: { base64: string; mime?: string }[];
};

/** Supply-particular keys Capture asks for on top of the shared header shape. */
const SUPPLY_JSON_FIELDS =
  '"nominal_voltage": string (volts), "nominal_frequency": string (Hz), "prospective_fault_current": string (kA), "external_loop_impedance": string (Ze, ohms), "earthing_conductor_csa": string (material + mm2), "main_bonding_csa": string (material + mm2), "supply_polarity_confirmed": "yes" | "no", "earthing_conductor_verified": "yes" | "no", "bonding_verified": "yes" | "no", "main_bonding_to": string (comma list of water, gas, oil, steel, lightning, other), "premises_type": "domestic" | "commercial" | "industrial" | "other", "alterations_evidence": "yes" | "no" | "not_apparent", "records_available": "yes" | "no", "work_type": "new" | "addition" | "alteration". Leave any of these out unless the photos show it';

const CHECK_JSON_FIELD =
  '"check": [{"field": string (a top-level key above), "reason": string} | {"circuit": number (0-based index into circuits), "column": string (a circuits key), "reason": string}]';

export async function readCapturePhotos(
  input: ReadInput,
): Promise<{ ok: true; result: CaptureResult } | { ok: false; error: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { ok: false, error: "Not signed in" };
  if (!deriveAccess(ctx).can("use_certificates")) return { ok: false, error: "Certificates are turned off for your account." };
  if (!isCaptureCertType(input.certType)) return { ok: false, error: "Choose a certificate type." };

  const images = (input.images ?? []).filter((i) => i && typeof i.base64 === "string" && i.base64.length > 0);
  if (images.length === 0) return { ok: false, error: "Add at least one photo." };
  if (images.length > CAPTURE_MAX_PHOTOS) return { ok: false, error: `Up to ${CAPTURE_MAX_PHOTOS} photos at a time.` };

  // Don't spend an AI read on a certificate the package can't hold.
  const room = await checkCertificateAllowance(ctx);
  if (!room.ok) return { ok: false, error: room.error };

  // A cost guard, not a security boundary: one person can't loop the AI endlessly.
  const gate = rateLimit(`capture:${ctx.userId}`, 30, 10 * 60 * 1000);
  if (!gate.ok) return { ok: false, error: "That's a lot of reads in a short time. Try again in a few minutes." };

  const meta = CERT_TYPE_META[input.certType];
  const prompt = [
    `You are reading photos an electrician took on site, to fill a UK ${meta.label} (${meta.full}).`,
    `There are ${images.length} photo(s). They can show the consumer unit or distribution board, the circuit chart on the board door, handwritten notes, a paper test sheet or a test instrument's screen. Read every photo and combine them into ONE certificate.`,
    "Schedule of Test Results: output ONE 'circuits' row per circuit / way, in circuit-number order. Take the device type, rating, BS EN number and RCD / RCBO from the board; circuit descriptions from the circuit chart or labels; cable sizes from the chart or notes; test readings (R1+R2, R2, ring r1/rn/r2, insulation resistance, Zs, RCD disconnection time, polarity) ONLY from the notes, test sheet or instrument photos.",
    "Never invent a test reading. If a reading is not in the photos, leave it out.",
    "Readings like '>999' or '>200' for insulation resistance: return the number (999, 200).",
    "You may fill maxZsPermitted from the BS 7671 tables using the device type and rating (the review labels that column as looked up, so don't add those to 'check').",
    "Anything hard to read, conflicting between photos, or inferred rather than read: still fill it if you reasonably can, and add it to 'check' with a short reason (under 12 words) so the electrician looks at it.",
    "Observations: record anything the notes code as C1, C2, C3 or FI.",
    "Return ONLY a JSON object (no markdown) with any of these keys you can determine; OMIT keys you can't:",
    `{${CERT_HEADER_JSON_FIELDS}, ${SUPPLY_JSON_FIELDS}, "circuits": [${CIRCUIT_ROW_JSON_SHAPE}], ${CHECK_JSON_FIELD}}`,
  ].join("\n");

  let parsed: Record<string, unknown>;
  try {
    parsed = await callGeminiJSON({ prompt, images });
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Couldn't read the photos." };
  }

  const fields = parseCertEditFields(parsed);
  const checks = parseCaptureChecks(parsed.check, fields.circuits?.length ?? 0);
  return { ok: true, result: { fields, checks } };
}

type CompleteInput = {
  certType: CaptureCertType;
  jobId: string | null;
  fields: CertEditFields;
};

/**
 * Save a checked capture as a certificate on the job. Returns the new cert id and,
 * when there is a job, the storage folder the photos go in — the job OWNER's uid +
 * `jobs/<id>`, the same prefix the job's own attachments use (FileAttachments), so
 * `addDocument`'s WEB-337 path check accepts them and they show on the job.
 */
export async function completeCapture(
  input: CompleteInput,
): Promise<
  { ok: true; certId: string; photoFolder: string | null; warning?: string } | { ok: false; error: string }
> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { ok: false, error: "Not signed in" };
  if (!deriveAccess(ctx).can("use_certificates")) return { ok: false, error: "Certificates are turned off for your account." };
  if (!isCaptureCertType(input.certType)) return { ok: false, error: "Choose a certificate type." };

  const room = await checkCertificateAllowance(ctx);
  if (!room.ok) return { ok: false, error: room.error };

  const supabase = await createClient();

  // The job is read through RLS first, so a job id the caller can't see stops here.
  let jobOwner: string | null = null;
  if (input.jobId) {
    const { data: job } = await supabase.from("jobs").select("id, electrician_id").eq("id", input.jobId).maybeSingle();
    if (!job) return { ok: false, error: "That job wasn't found." };
    jobOwner = (job as { electrician_id: string }).electrician_id;
  }

  const { data: created, error: createErr } = await supabase
    .from("eicr_certificates")
    .insert({
      electrician_id: ctx.userId,
      certificate_type: input.certType,
      status: "in_progress",
      installation_address: "",
      certificate_number: newCertReference(input.certType),
      type_data: {},
    })
    .select("id, certificate_number")
    .single();
  if (createErr || !created) {
    return {
      ok: false,
      error: friendlyAllowanceError(createErr?.message) ?? createErr?.message ?? "Couldn't create the certificate.",
    };
  }
  const certId = created.id as string;

  // Link first: it stamps job_id + project_id and pulls the job's customer onto the
  // cert. The capture then fills in on top — but a box the photos didn't cover keeps
  // the job's value instead of being blanked by the save below.
  let fromJob: Partial<CertEditFields> = {};
  let warning: string | undefined;
  const linked = input.jobId ? await linkCertToCustomer(certId, input.jobId) : null;
  if (linked?.error) {
    // Keep the electrician's work: save the certificate unlinked and say so.
    warning = "Saved the certificate, but couldn't link it to the job. Link it from the certificate.";
  } else if (input.jobId) {
    const { data: snap } = await supabase
      .from("eicr_certificates")
      .select("client_name, client_phone, client_email, client_address, installation_address")
      .eq("id", certId)
      .maybeSingle();
    if (snap) {
      const s = snap as Record<string, string | null>;
      fromJob = {
        client_name: s.client_name ?? "",
        client_phone: s.client_phone ?? "",
        client_email: s.client_email ?? "",
        client_address: s.client_address ?? "",
        installation_address: s.installation_address ?? "",
      };
    }
  }

  const f = input.fields;
  const keep = (captured: string, fallback: string | undefined) => (captured?.trim() ? captured : fallback ?? "");
  const merged: CertEditFields = {
    ...f,
    status: "in_progress", // signatures + issue happen in the certificate editor
    certificate_number: (created.certificate_number as string | null) ?? f.certificate_number,
    client_name: keep(f.client_name, fromJob.client_name),
    client_phone: keep(f.client_phone, fromJob.client_phone),
    client_email: keep(f.client_email, fromJob.client_email),
    client_address: keep(f.client_address, fromJob.client_address),
    installation_address: keep(f.installation_address, fromJob.installation_address),
  };

  const saved = await saveCertificate(certId, merged);
  if (saved.error) {
    // Don't leave an empty certificate behind for a capture that didn't save.
    await supabase.from("eicr_certificates").delete().eq("id", certId).eq("electrician_id", ctx.userId);
    return { ok: false, error: saved.error };
  }

  revalidatePath("/dashboard/capture");
  if (input.jobId) revalidatePath(`/dashboard/jobs/${input.jobId}`);
  const photoFolder = input.jobId && jobOwner && !warning ? `${jobOwner}/jobs/${input.jobId}` : null;
  return { ok: true, certId, photoFolder, warning };
}
