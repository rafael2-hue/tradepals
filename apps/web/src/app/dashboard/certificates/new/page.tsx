import { redirect } from "next/navigation";
import { getAuthContext, requireTabAccess } from "@/lib/auth";
import { checkCertificateAllowance } from "@/lib/billing";
import { createClient } from "@/lib/supabase/server";
import { CERT_TYPE_META, newCertReference, type CertType } from "@/lib/certificates-types";

export const dynamic = "force-dynamic";

/**
 * Direct certificate creation (WEB-366). A Tools tile links straight here with
 * ?type=<cert type>; we insert an empty cert of that type and land on its editor —
 * no list, no re-pick. The insert is done inline (mirroring createEmptyCertificate)
 * rather than via that server action, because the action calls revalidatePath, which
 * Next.js forbids during a render. We redirect straight to the new editor, so
 * revalidating the list here isn't needed.
 */
const VALID = new Set(Object.keys(CERT_TYPE_META));

export default async function NewCertificatePage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  await requireTabAccess("/dashboard/certificates");
  const { type } = await searchParams;
  const certType: CertType = type && VALID.has(type) ? (type as CertType) : "eicr";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/dashboard/certificates");

  // Package allowance (lib/packages.ts): out of certificates → the Plan page, which
  // shows the count and the way to more. A no-op until packages are enforced.
  const { ctx } = await getAuthContext();
  if (ctx && !(await checkCertificateAllowance(ctx)).ok) redirect("/dashboard/settings/billing");

  // WEB-435 — stamp the auto-reference here too, so a cert created from a Tools tile
  // (this direct /new path) carries its number exactly like the NewCertificateMenu path.
  const { data, error } = await supabase
    .from("eicr_certificates")
    .insert({
      electrician_id: user.id,
      certificate_type: certType,
      status: "in_progress",
      installation_address: "",
      certificate_number: newCertReference(certType),
      type_data: {},
    })
    .select("id")
    .single();

  redirect(error || !data ? "/dashboard/certificates" : `/dashboard/certificates/${data.id}`);
}
