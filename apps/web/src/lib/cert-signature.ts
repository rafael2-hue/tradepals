import type { createClient } from "@/lib/supabase/server";
import type { CertType } from "@/lib/certificates-types";

/**
 * Drawn signatures on certificates — the phone app's storage, as-is (SPT-292,
 * migration 033): `eicr_certificates.signatures` holds a PNG data URL per role
 * (`inspector` · `installer` · `designer` · `authoriser`), and
 * `inspector_signature_date` (migration 005, text YYYY-MM-DD) the day it was signed.
 * The web signs as the inspector (SignaturePad); the printed certificate puts each
 * role's signature on its line (cert-pdf/primitives `signatureOf`).
 */

export type SignatureRole = "inspector" | "installer" | "designer" | "authoriser";

/** A signature from the pad: a PNG data URL. */
const PNG_DATA_URL = /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/;
/** A cropped signature is ~10–40 KB; anything past this isn't one. */
const MAX_SIGNATURE_CHARS = 300_000;

export function isSignatureDataUrl(v: unknown): v is string {
  return typeof v === "string" && v.length <= MAX_SIGNATURE_CHARS && PNG_DATA_URL.test(v);
}

/**
 * The other declarations the inspector's signature also goes on, because on these forms
 * one person usually signs them all: an EIC's design and construction (the form already
 * prints the inspector as Designer No 1), a Minor Works' "certified by" (the installer).
 * The signing screen says so before it's signed.
 */
export function alsoSignsAs(type: CertType): SignatureRole[] {
  if (type === "eic") return ["designer", "installer"];
  if (type === "meiwc") return ["installer"];
  return [];
}

/** What signing does on this certificate, said under the signature box. */
export function signatureNote(type: CertType): string {
  return type === "eic"
    ? "It goes on the design, construction and inspection declarations, with today's date."
    : "It goes on the declaration, with today's date.";
}

/** Today in the UK, YYYY-MM-DD — the format the phone app writes. */
function signingDate(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(new Date());
}

type Db = Awaited<ReturnType<typeof createClient>>;

/**
 * Put the inspector's signature on a certificate, or take it off (`null`). Other
 * roles' signatures are kept; the ones it also signs as (`alsoSignsAs`) are filled
 * only where they're empty or still hold this inspector's last signature, so a
 * different designer's or installer's signature is never overwritten.
 */
export async function writeInspectorSignature(
  supabase: Db,
  userId: string,
  certId: string,
  signature: string | null,
): Promise<{ error: string | null }> {
  if (signature !== null && !isSignatureDataUrl(signature)) {
    return { error: "That signature couldn't be saved. Clear it and sign again." };
  }
  const { data, error: readErr } = await supabase
    .from("eicr_certificates")
    .select("certificate_type, signatures")
    .eq("id", certId)
    .eq("electrician_id", userId)
    .maybeSingle();
  if (readErr) return { error: readErr.message };
  if (!data) return { error: "Certificate not found." };
  const row = data as { certificate_type: string | null; signatures: unknown };

  const cur = row.signatures;
  const next: Record<string, unknown> =
    cur && typeof cur === "object" && !Array.isArray(cur) ? { ...(cur as Record<string, unknown>) } : {};
  const last = next.inspector;
  for (const role of ["inspector", ...alsoSignsAs((row.certificate_type ?? "eicr") as CertType)]) {
    if (role !== "inspector" && next[role] && next[role] !== last) continue;
    if (signature) next[role] = signature;
    else delete next[role];
  }

  const patch: Record<string, unknown> = { signatures: Object.keys(next).length ? next : null };
  if (signature) patch.inspector_signature_date = signingDate();
  const { error } = await supabase.from("eicr_certificates").update(patch).eq("id", certId).eq("electrician_id", userId);
  return { error: error ? error.message : null };
}
