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
    <div className="flex flex-col gap-4 p-4 sm:p-5 lg:h-[100dvh] lg:gap-5 lg:overflow-hidden lg:p-6">
      <header className="flex shrink-0 items-center justify-end gap-2">
        <Link
          href="/dashboard/certificates/templates"
          className="inline-flex h-[44px] items-center gap-2 rounded-full border border-line bg-paper px-5 text-[14px] font-medium text-ink hover:bg-canvas"
        >
          <LayoutTemplate className="h-4 w-4" /> My templates
        </Link>
      </header>

      <div className="min-h-0 flex-1 lg:overflow-y-auto">
        <CertificatesTable rows={rows} />
      </div>
    </div>
  );
}
