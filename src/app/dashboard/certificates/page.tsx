import ComingSoon from "@/components/dashboard/ComingSoon";
import { requireTabAccess } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function CertificatesPage() {
  await requireTabAccess("/dashboard/certificates");
  return (
    <ComingSoon
      title="Certificates"
      ticket="WEB-33"
      blurb="BS 7671 compliance certificates (EICR / EIC / MEIWC) — review, manage templates, and export from the desk."
    />
  );
}
