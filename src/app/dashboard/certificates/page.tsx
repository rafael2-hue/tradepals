import Link from "next/link";
import { LayoutTemplate } from "lucide-react";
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
      <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-medium tracking-[-0.02em] text-ink">Certificates</h1>
          <p className="mt-1.5 text-[15px] text-muted">EICR, EIC and MEIWC across the account — open one to edit, scan or export.</p>
        </div>
        <Link
          href="/dashboard/certificates/templates"
          className="inline-flex h-[44px] items-center gap-2 rounded-full border border-line bg-paper px-5 text-[14px] font-medium text-ink hover:bg-canvas"
        >
          <LayoutTemplate className="h-4 w-4" /> My templates
        </Link>
      </header>

      <CertificatesTable rows={rows} />
    </div>
  );
}
