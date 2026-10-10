"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import { callGeminiJSON } from "@/lib/gemini";
import { rateLimit } from "@/lib/rate-limit";
import { checkCertificateAllowance, friendlyAllowanceError } from "@/lib/billing";
import { CERT_HEADER_JSON_FIELDS, CIRCUIT_ROW_JSON_SHAPE, parseCertEditFields } from "@/lib/cert-extract";
import { CERT_TYPE_META, newCertReference, type CertEditFields, type CertType } from "@/lib/certificates-types";
import { getCertEditFields } from "@/lib/certificates";
import { isSignatureDataUrl, writeInspectorSignature } from "@/lib/cert-signature";
import { isSpecialistType, specialistSpec, type SpecialistCertType, type SpecialistTypeData } from "@/lib/specialist-certs";
import {
  CAPTURE_MAX_PHOTOS,
  copyBaseFromCert,
  isCaptureCertType,
  parseCaptureChecks,
  type CaptureCertType,
  type CaptureResult,
} from "@/lib/capture";
import {
  autofillSpecialistCert,
  linkCertToCustomer,
  saveCertificate,
  saveSpecialistCert,
  type SpecialistCertFields,
} from "@/app/dashboard/certificates/actions";

/**
 * Capture (the photo → certificate flow). Three actions:
 *
 *   readCapturePhotos  — every photo in ONE Gemini turn, so the board, the circuit
 *                        chart and the test sheet are cross-referenced into one
 *                        certificate. Returns the fields AND the values the model
 *                        flagged as unsure, which the review surfaces for checking.
 *   completeCapture    — the electrician has checked every section: create the
 *                        certificate, link it to the job (which pulls the customer
 *                        snapshot, WEB-351), and save what they approved — signed
 *                        and completed when they signed at the end of Capture.
 *
 *   captureSpecialistCert — the specialist types (PAT, fire, EV, solar…): read the
 *                        photos into that type's own fields, create the certificate
 *                        on the job and hand back its id; it's checked in its editor.
 *   startBlankCertificate — no photos at all: an EICR / EIC / MEIWC started blank on
 *                        the job, filled in by hand in its editor.
 *
 * For EICR / EIC / MEIWC nothing is written until completeCapture — reading is side-effect free.
 */

type ReadInput = {
  certType: CaptureCertType;
  images: { base64: string; mime?: string }[];
  /** The electrician's own notes from the job: typed, pasted or dictated. */
  notes?: string;
};

/** Longest notes one read takes (a long job's worth of notes is well under this). */
const MAX_NOTES = 8000;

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
  const notes = typeof input.notes === "string" ? input.notes.trim().slice(0, MAX_NOTES) : "";
  if (images.length === 0 && !notes) return { ok: false, error: "Add a photo or your notes." };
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
    images.length
      ? `There are ${images.length} photo(s). They can show the consumer unit or distribution board, the circuit chart on the board door, handwritten notes, a paper test sheet (possibly photographed sideways) or a test instrument's screen. Read every photo and combine them into ONE certificate.`
      : "There are no photos: fill the certificate from the electrician's notes below.",
    "Schedule of Test Results: output ONE 'circuits' row per circuit / way, in circuit-number order. Take the device type, rating, BS EN number and RCD / RCBO from the board; circuit descriptions from the circuit chart or labels; cable sizes from the chart or notes; test readings (R1+R2, R2, ring r1/rn/r2, insulation resistance, Zs, RCD disconnection time, polarity) ONLY from the notes, test sheet or instrument photos.",
    "Never invent a test reading. If a reading is not in the photos, leave it out.",
    "Readings like '>999' or '>200' for insulation resistance: return the number (999, 200).",
    "You may fill maxZsPermitted from the BS 7671 tables using the device type and rating (the review labels that column as looked up, so don't add those to 'check').",
    "Anything hard to read, conflicting between photos, or inferred rather than read: still fill it if you reasonably can, and add it to 'check' with a short reason (under 12 words) so the electrician looks at it.",
    "Observations: record anything the notes or photos code as C1, C2, C3 or FI. Keep the electrician's code where they gave one.",
    ...(notes
      ? [
          "",
          "THE ELECTRICIAN'S NOTES from this job (typed, pasted or dictated; shorthand is normal):",
          '"""',
          notes,
          '"""',
          "Use the notes as a source as reliable as the photos:",
          "- A circuit list like '4 downstairs sockets kitchen x8' means circuit 4, described 'Downstairs sockets (kitchen)', serving 8 points (pointsServed: 8). 'spare' is a spare way. Use the notes' descriptions and circuit numbers where the photos don't contradict them.",
          "- Each defect in the notes becomes one observation: a short, professional description, and the location if given. If the notes give a code (C1, C2, C3, FI) use it. If not, suggest the code an inspector would normally give under BS 7671 / IET Guidance Note 3 and set \"suggested\": true on that observation: the electrician confirms every suggested code.",
          "- A defect marked fixed, sorted, replaced or rectified on the day: still record it, with \"rectified\": true.",
          "- Things outside BS 7671 (for example a missing heat or smoke detector) go in as observations with no code (empty string) and a recommendation, unless the notes give a code.",
          "- Addresses, flat numbers and dates in the notes fill installation_address and date_of_inspection (YYYY-MM-DD) if the photos don't.",
        ]
      : []),
    "Return ONLY a JSON object (no markdown) with any of these keys you can determine; OMIT keys you can't:",
    `{${CERT_HEADER_JSON_FIELDS.replace('"recommendation": string}', '"recommendation": string, "rectified": boolean, "suggested": boolean}')}, ${SUPPLY_JSON_FIELDS}, "circuits": [${CIRCUIT_ROW_JSON_SHAPE}], ${CHECK_JSON_FIELD}}`,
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
  /** The inspector's signature from Capture's last step (a PNG data URL). With it the
   *  certificate is saved signed and completed, ready to download; without, in progress. */
  signature?: string | null;
};

/**
 * Save a checked capture as a certificate on the job. Returns the new cert id, whether
 * it was signed (and so completed) and, when there is a job, the storage folder the
 * photos go in — the job OWNER's uid + `jobs/<id>`, the same prefix the job's own
 * attachments use (FileAttachments), so `addDocument`'s WEB-337 path check accepts
 * them and they show on the job.
 */
export async function completeCapture(
  input: CompleteInput,
): Promise<
  | { ok: true; certId: string; signed: boolean; photoFolder: string | null; warning?: string }
  | { ok: false; error: string }
> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { ok: false, error: "Not signed in" };
  if (!deriveAccess(ctx).can("use_certificates")) return { ok: false, error: "Certificates are turned off for your account." };
  if (!isCaptureCertType(input.certType)) return { ok: false, error: "Choose a certificate type." };
  if (input.signature != null && !isSignatureDataUrl(input.signature)) {
    return { ok: false, error: "That signature couldn't be saved. Clear it and sign again." };
  }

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

  // Signed at the end of Capture: the signature goes on first, and the certificate is
  // completed only if it did, so it's never completed unsigned.
  let signed = false;
  if (input.signature) {
    const sig = await writeInspectorSignature(supabase, ctx.userId, certId, input.signature);
    if (sig.error) {
      warning = [warning, "The signature didn't save. Open the certificate to sign it."].filter(Boolean).join(" ");
    } else signed = true;
  }

  const f = input.fields;
  const keep = (captured: string, fallback: string | undefined) => (captured?.trim() ? captured : fallback ?? "");
  const merged: CertEditFields = {
    ...f,
    status: signed ? "completed" : "in_progress",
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
  const photoFolder = input.jobId && jobOwner && !linked?.error ? `${jobOwner}/jobs/${input.jobId}` : null;
  return { ok: true, certId, signed, photoFolder, warning };
}

type SpecialistInput = {
  certType: SpecialistCertType;
  jobId: string | null;
  /** The photos to read. None = start the certificate blank. */
  images: { base64: string; mime?: string }[];
  /** The electrician's today (YYYY-MM-DD): the inspection date unless the photos say otherwise. */
  today: string;
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Capture for the specialist types (PAT, fire alarm, emergency lighting, EV charger,
 * solar PV, battery storage, G98/G99 DNO). Their fields are spec-driven (`type_data`),
 * so Capture's part-by-part check for EICR / EIC / MEIWC doesn't fit them; the type's
 * own certificate editor is where they're checked. So: read the photos into that
 * type's fields (the same specialist autofill the editor's Scan uses), create the
 * certificate in progress, link it to the job (customer + address from the job) and
 * return its id for the editor. Nothing is created if the read fails.
 */
export async function captureSpecialistCert(
  input: SpecialistInput,
): Promise<
  | { ok: true; certId: string; photoFolder: string | null; read: boolean; warning?: string }
  | { ok: false; error: string }
> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { ok: false, error: "Not signed in" };
  if (!deriveAccess(ctx).can("use_certificates")) return { ok: false, error: "Certificates are turned off for your account." };
  if (typeof input.certType !== "string" || !isSpecialistType(input.certType as CertType)) {
    return { ok: false, error: "Choose a certificate type." };
  }
  const type = input.certType;

  const images = (input.images ?? []).filter((i) => i && typeof i.base64 === "string" && i.base64.length > 0);
  if (images.length > CAPTURE_MAX_PHOTOS) return { ok: false, error: `Up to ${CAPTURE_MAX_PHOTOS} photos at a time.` };

  const room = await checkCertificateAllowance(ctx);
  if (!room.ok) return { ok: false, error: room.error };

  const supabase = await createClient();

  // The job is read through RLS first, so a job id the caller can't see stops here,
  // before any AI read is spent.
  let jobOwner: string | null = null;
  if (input.jobId) {
    const { data: job } = await supabase.from("jobs").select("id, electrician_id").eq("id", input.jobId).maybeSingle();
    if (!job) return { ok: false, error: "That job wasn't found." };
    jobOwner = (job as { electrician_id: string }).electrician_id;
  }

  // 1 · Read the photos into this type's header, details and tables.
  const spec = specialistSpec(type);
  let header: Record<string, string> = {};
  let typeData: SpecialistTypeData = {};
  if (images.length > 0) {
    const gate = rateLimit(`capture:${ctx.userId}`, 30, 10 * 60 * 1000);
    if (!gate.ok) return { ok: false, error: "That's a lot of reads in a short time. Try again in a few minutes." };
    const res = await autofillSpecialistCert({ type, images });
    if (!res.ok) return { ok: false, error: res.error };
    header = res.header;
    // Keep only the boxes this certificate has, so nothing stray lands in type_data.
    const detailKeys = new Set(spec.details.map((d) => d.key));
    const details = Object.fromEntries(Object.entries(res.details).filter(([k]) => detailKeys.has(k)));
    const tables: Record<string, Array<Record<string, string>>> = {};
    for (const t of spec.tables) {
      const cols = new Set(t.columns.map((c) => c.key));
      const rows = (res.tables[t.key] ?? [])
        .map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => cols.has(k))))
        .filter((r) => Object.keys(r).length > 0);
      if (rows.length) tables[t.key] = rows;
    }
    typeData = { details, tables };
  }

  // 2 · Create the certificate, in progress: it's checked and signed in its editor.
  const { data: created, error: createErr } = await supabase
    .from("eicr_certificates")
    .insert({
      electrician_id: ctx.userId,
      certificate_type: type,
      status: "in_progress",
      installation_address: "",
      certificate_number: newCertReference(type),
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

  // 3 · Link to the job: stamps job_id + project_id and pulls the customer onto the cert.
  let fromJob: Record<string, string> = {};
  let warning: string | undefined;
  const linked = input.jobId ? await linkCertToCustomer(certId, input.jobId) : null;
  if (linked?.error) {
    warning = "Saved the certificate, but couldn't link it to the job. Link it from the certificate.";
  } else if (input.jobId) {
    const { data: snap } = await supabase
      .from("eicr_certificates")
      .select("client_name, client_phone, client_email, client_address, installation_address")
      .eq("id", certId)
      .maybeSingle();
    if (snap) {
      fromJob = Object.fromEntries(
        Object.entries(snap as Record<string, string | null>).map(([k, v]) => [k, v ?? ""]),
      );
    }
  }

  // 4 · Save what was read on top. A box the photos didn't cover keeps the job's
  // value; dates go in only as YYYY-MM-DD (they're date columns).
  const pick = (k: string) => (header[k]?.trim() ? header[k].trim() : fromJob[k] ?? "");
  const date = (v: string | undefined) => (v && ISO_DATE.test(v.trim()) ? v.trim() : "");
  const fields: SpecialistCertFields = {
    status: "in_progress",
    certificate_number: (created.certificate_number as string | null) ?? "",
    client_name: pick("client_name"),
    client_address: pick("client_address"),
    client_phone: pick("client_phone"),
    client_email: pick("client_email"),
    installation_address: pick("installation_address"),
    installation_description: pick("installation_description"),
    installation_occupier: pick("installation_occupier"),
    contractor_name: pick("contractor_name"),
    contractor_registration: pick("contractor_registration"),
    contractor_phone: "",
    contractor_email: "",
    inspector_name: pick("inspector_name"),
    inspector_position: pick("inspector_position"),
    date_of_inspection: date(header.date_of_inspection) || date(input.today),
    date_of_next_inspection: date(header.date_of_next_inspection),
    overall_comments: "",
    type_data: typeData,
  };
  const saved = await saveSpecialistCert(certId, fields);
  if (saved.error) {
    // Don't leave an empty certificate behind for a capture that didn't save.
    await supabase.from("eicr_certificates").delete().eq("id", certId).eq("electrician_id", ctx.userId);
    return { ok: false, error: saved.error };
  }

  revalidatePath("/dashboard/capture");
  if (input.jobId) revalidatePath(`/dashboard/jobs/${input.jobId}`);
  const photoFolder = input.jobId && jobOwner && !warning ? `${jobOwner}/jobs/${input.jobId}` : null;
  return { ok: true, certId, photoFolder, read: images.length > 0, warning };
}

/**
 * Start an EICR / EIC / Minor Works with no photos (founder, 9 Oct 2026: Capture is
 * where every certificate begins, photos or not). Creates it in progress, puts it on
 * the job when one is chosen (which pulls the customer onto it, WEB-351) and hands
 * back its id, so it opens in its editor to fill in by hand. Specialist types start
 * blank through captureSpecialistCert.
 */
export async function startBlankCertificate(input: {
  certType: string;
  jobId?: string | null;
}): Promise<{ ok: true; certId: string; warning?: string } | { ok: false; error: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { ok: false, error: "Not signed in" };
  if (!deriveAccess(ctx).can("use_certificates")) return { ok: false, error: "Certificates are turned off for your account." };
  if (!isCaptureCertType(input.certType)) return { ok: false, error: "Choose a certificate type." };
  const type = input.certType;

  const room = await checkCertificateAllowance(ctx);
  if (!room.ok) return { ok: false, error: room.error };

  const supabase = await createClient();
  // Read the job through RLS first, so a job the caller can't see stops here.
  if (input.jobId) {
    const { data: job } = await supabase.from("jobs").select("id").eq("id", input.jobId).maybeSingle();
    if (!job) return { ok: false, error: "That job wasn't found." };
  }

  const { data: created, error } = await supabase
    .from("eicr_certificates")
    .insert({
      electrician_id: ctx.userId,
      certificate_type: type,
      status: "in_progress",
      installation_address: "",
      certificate_number: newCertReference(type),
      type_data: {},
    })
    .select("id")
    .single();
  if (error || !created) {
    return { ok: false, error: friendlyAllowanceError(error?.message) ?? error?.message ?? "Couldn't start the certificate." };
  }
  const certId = created.id as string;

  let warning: string | undefined;
  if (input.jobId) {
    const linked = await linkCertToCustomer(certId, input.jobId);
    if (linked.error) warning = "Started the certificate, but couldn't put it on the job. Link it from the certificate.";
    revalidatePath(`/dashboard/jobs/${input.jobId}`);
  }
  revalidatePath("/dashboard/certificates");
  return { ok: true, certId, warning };
}

/**
 * Start a capture from an earlier certificate (lib/capture.ts copyBaseFromCert): the
 * board, circuits, supply and firm carry over; readings, defects, address and date
 * don't. Read through the owner's own rows only (getCertEditFields).
 */
export async function loadCopySource(
  id: string,
): Promise<{ ok: true; fields: CertEditFields } | { ok: false; error: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { ok: false, error: "Not signed in" };
  if (!deriveAccess(ctx).can("use_certificates")) return { ok: false, error: "Certificates are turned off for your account." };
  if (typeof id !== "string" || !id) return { ok: false, error: "Choose a certificate." };
  const f = await getCertEditFields(ctx, id);
  if (!f) return { ok: false, error: "That certificate wasn't found." };
  return { ok: true, fields: copyBaseFromCert(f) };
}
