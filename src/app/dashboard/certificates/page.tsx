import Link from "next/link";
import { LayoutTemplate } from "@/lib/icons";
import { getAuthContext, requireTabAccess } from "@/lib/auth";
import { listCertificates } from "@/lib/certificates";
import CertificatesTable from "@/components/dashboard/CertificatesTable";
import NewCertificateMenu from "@/components/dashboard/NewCertificateMenu";
import RealtimeRefresh from "@/components/dashboard/RealtimeRefresh";
import Page from "@/components/dashboard/Page";

export const dynamic = "force-dynamic";

export default async function CertificatesPage() {
  await requireTabAccess("/dashboard/certificates");
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const rows = await listCertificates(ctx);

  return (
    <Page
      breadcrumb={[{ label: "Workspace" }, { label: "Certificates" }]}
      title="Certificates"
      actions={
        <div className="flex items-center gap-2">
          <Link
            href="/dashboard/certificates/templates"
            className="inline-flex h-[44px] items-center gap-2 rounded-full border border-line bg-paper px-5 text-[13px] font-medium text-ink hover:bg-canvas"
          >
            <LayoutTemplate className="h-4 w-4" /> My templates
          </Link>
          <NewCertificateMenu />
        </div>
      }
    >
      <RealtimeRefresh subs={[{ table: "eicr_certificates" }]} />
      <CertificatesTable rows={rows} />
    </Page>
  );
}
