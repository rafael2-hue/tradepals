"use server";

import { revalidatePath } from "next/cache";
import { getAuthContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { renderEdnPdf } from "@/lib/edn-pdf";
import type { EdnFields } from "@/lib/edn";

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
