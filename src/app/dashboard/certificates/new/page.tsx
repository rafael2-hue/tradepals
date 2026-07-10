import { redirect } from "next/navigation";
import { requireTabAccess } from "@/lib/auth";
import { createEmptyCertificate } from "@/app/dashboard/certificates/actions";
import { CERT_TYPE_META, type CertType } from "@/lib/certificates-types";

export const dynamic = "force-dynamic";

/**
 * Direct certificate creation (WEB-366). A Tools tile links straight here with
 * ?type=<cert type>; we create an empty cert of that type server-side and land on
 * its editor — no list, no re-pick. Reuses `createEmptyCertificate` (exactly as
 * NewCertificateMenu does) so there's a single insert path.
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
  const res = await createEmptyCertificate(certType);
  redirect(res.id ? `/dashboard/certificates/${res.id}` : "/dashboard/certificates");
}
