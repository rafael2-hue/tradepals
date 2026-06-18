import { getAuthContext, requireTabAccess } from "@/lib/auth";
import { listCertificates } from "@/lib/certificates";
import CertificatesTable from "@/components/dashboard/CertificatesTable";

export const dynamic = "force-dynamic";

export default async function CertificatesPage() {
  await requireTabAccess("/dashboard/certificates");
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const rows = await listCertificates(ctx);

  return (
    <div className="px-6 py-8 sm:px-10 sm:py-10">
      <header className="mb-6">
        <h1 className="text-[26px] font-medium tracking-[-0.02em] text-ink">Certificates</h1>
        <p className="mt-1.5 text-[15px] text-muted">
          EICR, EIC and MEIWC across the account. Editing and PDF export from the web are coming next.
        </p>
      </header>

      <CertificatesTable rows={rows} />
    </div>
  );
}
