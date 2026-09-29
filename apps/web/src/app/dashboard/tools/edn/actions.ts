"use server";

import { revalidatePath } from "next/cache";
import { getAuthContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { callGeminiJSON } from "@/lib/gemini";
import { renderEdnPdf } from "@/lib/edn-pdf";
import { ISOLATION_OPTIONS, type DangerCode, type EdnFields } from "@/lib/edn";

/**
 * WEB-343 — render the Electrical Danger Notification to a branded PDF, save it
 * into the `documents` bucket and index it (the documents insert). Reuses the
 * shared PDF stack + electrician branding. No schema change.
 */
export type SaveEdnResult = { ok: true; name: string; url: string | null } | { ok: false; error: string };

export async function saveEdnToDocuments(fields: EdnFields): Promise<SaveEdnResult> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { ok: false, error: "Not signed in" };

  const supabase = await createClient();
  const { data: biz } = await supabase
    .from("electricians")
    .select("business_name, logo_url, invoice_logo_url, invoice_brand_color, phone, email")
    .eq("id", ctx.userId)
    .maybeSingle();

  let bytes: Buffer;
  try {
    bytes = await renderEdnPdf({
      business: {
        name: (biz?.business_name as string) ?? "",
        logoUrl: (biz?.invoice_logo_url as string) || (biz?.logo_url as string) || null,
        phone: (biz?.phone as string) ?? "",
        email: (biz?.email as string) ?? "",
        brandColor: (biz?.invoice_brand_color as string) || undefined,
      },
      fields,
    });
  } catch {
    return { ok: false, error: "Couldn't render the notification. Try again." };
  }

  const stamp = fields.date || new Date().toISOString().slice(0, 10);
  const fileName = `Danger notification${fields.reference ? ` ${fields.reference}` : ""} ${stamp}.pdf`.replace(/[\\/:*?"<>|]/g, "-");
  const path = `${ctx.userId}/edn/edn-${Date.now()}.pdf`;

  const { error: upErr } = await supabase.storage
    .from("documents")
    .upload(path, bytes, { upsert: true, contentType: "application/pdf" });
  if (upErr) return { ok: false, error: "Couldn't save to Documents." };

  const { error: insErr } = await supabase.from("documents").insert({
    electrician_id: ctx.userId,
    name: fileName,
    path,
    size: bytes.byteLength,
    mime: "application/pdf",
    kind: "document",
  });
  if (insErr) return { ok: false, error: insErr.message };

  revalidatePath("/dashboard/documents");
  const { data: signed } = await supabase.storage.from("documents").createSignedUrl(path, 3600);
  return { ok: true, name: fileName, url: signed?.signedUrl ?? null };
}

/**
 * Voice/AI/photo autofill for the Danger Notification (WEB-371) — turn a spoken/typed
 * description of the defect (or a photo of the dangerous board/installation) into the
 * notice fields. Only the danger-relevant fields are returned; the account's own
 * contractor details are left untouched. Reuses the shared Gemini proxy.
 */
export async function generateEdn(input: {
  description: string;
  audioBase64?: string;
  audioMime?: string;
  imageBase64?: string;
  imageMime?: string;
}): Promise<{ ok: true; fields: Partial<EdnFields> } | { ok: false; error: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { ok: false, error: "Not signed in" };
  if (!input.description.trim() && !input.audioBase64 && !input.imageBase64) {
    return { ok: false, error: "Describe the danger, record a voice note, or photograph the defect first." };
  }

  const prompt = [
    "You are helping a UK electrician write an Electrical Danger Notification (BS 7671 / IET GN3) from their notes.",
    input.description.trim() ? `The engineer's notes: ${input.description.trim()}` : null,
    input.audioBase64 ? "The engineer's notes are in the attached audio — transcribe it." : null,
    input.imageBase64
      ? "A photo of the dangerous installation / consumer-unit / defect is attached — read it to describe the condition and its location."
      : null,
    "Return ONLY a JSON object (no markdown) with any of these keys you can determine; OMIT keys you can't:",
    '{"installationAddress": string, "defectLocation": string, "dangerCode": "C1"|"C2", "dangerousCondition": string, "adviceActionTaken": string, "isolationStatus": string}',
    'dangerCode: "C1" = danger present, risk of injury, immediate remedial action; "C2" = potentially dangerous, urgent remedial action.',
    `isolationStatus MUST be exactly one of: ${ISOLATION_OPTIONS.map((o) => `"${o}"`).join(", ")}.`,
    "defectLocation = where the defect is (e.g. \"Consumer unit, hallway\"). Write in clear, professional plain English. Do not invent details.",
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
    });
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "AI generation failed." };
  }

  const fields: Partial<EdnFields> = {};
  const str = (k: string) => (typeof parsed[k] === "string" && (parsed[k] as string).trim() ? (parsed[k] as string).trim() : undefined);
  for (const k of ["installationAddress", "defectLocation", "dangerousCondition", "adviceActionTaken"] as const) {
    const v = str(k);
    if (v !== undefined) fields[k] = v;
  }
  if (parsed.dangerCode === "C1" || parsed.dangerCode === "C2") fields.dangerCode = parsed.dangerCode as DangerCode;
  const iso = str("isolationStatus");
  if (iso && (ISOLATION_OPTIONS as readonly string[]).includes(iso)) fields.isolationStatus = iso;
  return { ok: true, fields };
}
