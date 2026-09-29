"use server";

import { revalidatePath } from "next/cache";
import { PDFDocument } from "pdf-lib";
import { getAuthContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { CERT_TYPE_META, type CertType } from "@/lib/certificates-types";
import { renderHandoverBase, type HandoverCert, type HandoverManifestItem } from "@/lib/handover-pdf";

/**
 * WEB-345 — assemble a branded client Handover / O&M pack. Renders the branded
 * cover + a summary page per selected certificate (from data the app already
 * holds), then merges the actual selected library files (test-result / RAMS
 * PDFs + images) onto the end with pdf-lib. Saves the merged PDF into the
 * `documents` bucket and indexes it. Reads existing tables only — no migration.
 */
const CERT_TYPES: readonly string[] = ["eicr", "eic", "meiwc", "pat", "fire_alarm", "emergency_lighting", "ev_charger"];
const typeOf = (t: unknown): CertType => (CERT_TYPES.includes(t as string) ? (t as CertType) : "eicr");
const s = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v : null);

export type BuildHandoverInput = {
  title: string;
  date: string;
  preparedBy: string;
  recipientName: string;
  recipientAddress: string;
  jobId: string | null;
  certIds: string[];
  documentIds: string[];
};

export type BuildHandoverResult =
  | { ok: true; name: string; url: string | null; skipped: string[] }
  | { ok: false; error: string };

export async function buildHandoverPack(input: BuildHandoverInput): Promise<BuildHandoverResult> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { ok: false, error: "Not signed in" };
  if (!input.certIds.length && !input.documentIds.length) {
    return { ok: false, error: "Select at least one certificate or document to include." };
  }

  const supabase = await createClient();

  // Business branding for the cover (RLS-scoped to the caller).
  const { data: biz } = await supabase
    .from("electricians")
    .select("business_name, logo_url, invoice_logo_url, invoice_brand_color, service_area, email, phone")
    .eq("id", ctx.userId)
    .maybeSingle();

  // Certificates — re-fetched + ownership-scoped (never trust the client ids alone).
  const certs: HandoverCert[] = [];
  const manifest: HandoverManifestItem[] = [];
  if (input.certIds.length) {
    const { data: certRows } = await supabase
      .from("eicr_certificates")
      .select(
        "id, certificate_type, certificate_number, client_name, installation_address, installation_description, date_of_inspection, date_of_next_inspection, overall_condition, overall_comments, contractor_name, inspector_name, supply_type, earthing_type, circuits, observations",
      )
      .eq("electrician_id", ctx.userId)
      .in("id", input.certIds);
    for (const raw of (certRows ?? []) as Record<string, unknown>[]) {
      const type = typeOf(raw.certificate_type);
      const meta = CERT_TYPE_META[type];
      const circuits = (Array.isArray(raw.circuits) ? (raw.circuits as Record<string, unknown>[]) : []).map((c, i) => ({
        number: String(c.circuitNumber ?? i + 1),
        designation: String(c.circuitDesignation ?? ""),
        ocpd: String(c.overcurrentDevice ?? ""),
        rating: c.overcurrentRating ? String(c.overcurrentRating) : "",
        zs: c.zs ? String(c.zs) : "",
        irLN: c.insulationResistanceLN ? String(c.insulationResistanceLN) : "",
        rcd: c.rcdTripTime ? String(c.rcdTripTime) : "",
        polarity: Boolean(c.polarity),
      }));
      const observations = (Array.isArray(raw.observations) ? (raw.observations as Record<string, unknown>[]) : []).map((o) => ({
        code: String(o.code ?? ""),
        description: String(o.description ?? ""),
        location: String(o.location ?? ""),
      }));
      certs.push({
        typeLabel: meta.label,
        typeFull: meta.full,
        certificateNumber: s(raw.certificate_number),
        clientName: s(raw.client_name),
        installationAddress: s(raw.installation_address),
        installationDescription: s(raw.installation_description),
        inspectionDate: s(raw.date_of_inspection),
        nextInspectionDate: s(raw.date_of_next_inspection),
        overallCondition: s(raw.overall_condition),
        overallComments: s(raw.overall_comments),
        contractorName: s(raw.contractor_name),
        inspectorName: s(raw.inspector_name),
        supplyEarthing: [s(raw.supply_type), s(raw.earthing_type)].filter(Boolean).join(" / ") || null,
        circuits,
        observations,
      });
      manifest.push({
        label: `${meta.label}${raw.certificate_number ? ` — No. ${String(raw.certificate_number)}` : ""}`,
        detail: [s(raw.installation_address), s(raw.date_of_inspection)].filter(Boolean).join(" · "),
      });
    }
  }

  // Documents to merge — re-fetched + ownership-scoped.
  type DocRow = { id: string; name: string; path: string; mime: string | null };
  let docRows: DocRow[] = [];
  if (input.documentIds.length) {
    const { data } = await supabase
      .from("documents")
      .select("id, name, path, mime")
      .eq("electrician_id", ctx.userId)
      .in("id", input.documentIds);
    docRows = (data ?? []) as DocRow[];
    for (const d of docRows) manifest.push({ label: d.name, detail: "" });
  }

  // 1) Branded cover + cert summary pages via @react-pdf/renderer.
  let baseBuf: Buffer;
  try {
    baseBuf = await renderHandoverBase({
      business: {
        name: (biz?.business_name as string) ?? "",
        logoUrl: (biz?.invoice_logo_url as string) || (biz?.logo_url as string) || null,
        address: (biz?.service_area as string) ?? "",
        email: (biz?.email as string) ?? "",
        phone: (biz?.phone as string) ?? "",
        brandColor: (biz?.invoice_brand_color as string) || undefined,
      },
      recipient: { name: input.recipientName, address: input.recipientAddress },
      title: input.title.trim() || "Handover & O&M Pack",
      date: input.date,
      preparedBy: input.preparedBy,
      certs,
      manifest,
    });
  } catch {
    return { ok: false, error: "Couldn't render the pack cover. Try again." };
  }

  // 2) Merge the actual library files on the end with pdf-lib.
  const skipped: string[] = [];
  let mergedBytes: Uint8Array;
  try {
    const out = await PDFDocument.load(baseBuf);
    for (const d of docRows) {
      const { data: blob, error: dlErr } = await supabase.storage.from("documents").download(d.path);
      if (dlErr || !blob) {
        skipped.push(d.name);
        continue;
      }
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const mime = (d.mime ?? "").toLowerCase();
      const nameLower = d.name.toLowerCase();
      try {
        if (mime.includes("pdf") || nameLower.endsWith(".pdf")) {
          const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
          const pages = await out.copyPages(src, src.getPageIndices());
          pages.forEach((p) => out.addPage(p));
        } else if (mime.includes("jpeg") || mime.includes("jpg") || nameLower.endsWith(".jpg") || nameLower.endsWith(".jpeg")) {
          embedImagePage(out, await out.embedJpg(bytes));
        } else if (mime.includes("png") || nameLower.endsWith(".png")) {
          embedImagePage(out, await out.embedPng(bytes));
        } else {
          // Spreadsheets and other non-page formats can't be merged into a PDF.
          skipped.push(d.name);
        }
      } catch {
        skipped.push(d.name);
      }
    }
    mergedBytes = await out.save();
  } catch {
    return { ok: false, error: "Couldn't build the merged PDF. Try again." };
  }

  // 3) Save to the documents bucket + index it.
  const stamp = new Date().toISOString().slice(0, 10);
  const fileName = `${(input.title.trim() || "Handover pack")} ${stamp}.pdf`.replace(/[\\/:*?"<>|]/g, "-");
  const path = `${ctx.userId}/handover/handover-${Date.now()}.pdf`;
  const { error: upErr } = await supabase.storage
    .from("documents")
    .upload(path, mergedBytes, { upsert: true, contentType: "application/pdf" });
  if (upErr) return { ok: false, error: "Couldn't save the pack to Documents." };

  const { error: insErr } = await supabase.from("documents").insert({
    electrician_id: ctx.userId,
    name: fileName,
    path,
    size: mergedBytes.byteLength,
    mime: "application/pdf",
    job_id: input.jobId ?? null,
    kind: "document",
  });
  if (insErr) return { ok: false, error: insErr.message };

  revalidatePath("/dashboard/documents");
  if (input.jobId) revalidatePath(`/dashboard/jobs/${input.jobId}`);

  const { data: signed } = await supabase.storage.from("documents").createSignedUrl(path, 3600);
  return { ok: true, name: fileName, url: signed?.signedUrl ?? null, skipped };
}

function embedImagePage(out: PDFDocument, img: { width: number; height: number }) {
  // A4 at 72dpi = 595 × 842pt. Fit the image inside a margin and centre it.
  const pageW = 595;
  const pageH = 842;
  const margin = 40;
  const maxW = pageW - margin * 2;
  const maxH = pageH - margin * 2;
  const scale = Math.min(maxW / img.width, maxH / img.height, 1);
  const w = img.width * scale;
  const h = img.height * scale;
  const page = out.addPage([pageW, pageH]);
  page.drawImage(img as Parameters<typeof page.drawImage>[0], {
    x: (pageW - w) / 2,
    y: (pageH - h) / 2,
    width: w,
    height: h,
  });
}
