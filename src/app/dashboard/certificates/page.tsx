import Link from "next/link";
import { LayoutTemplate } from "@/lib/icons";
import { getAuthContext, requireTabAccess } from "@/lib/auth";
import { listCertificates } from "@/lib/certificates";
import CertificatesTable from "@/components/dashboard/CertificatesTable";
import CertificatesToolbar from "@/components/dashboard/CertificatesToolbar";
import { CertificatesFilterProvider } from "@/components/dashboard/CertificatesFilter";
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
    <CertificatesFilterProvider rows={rows}>
      <Page
        breadcrumb={[{ label: "Workspace" }, { label: "Tools", href: "/dashboard/tools" }, { label: "Certificates" }]}
        title="Certificates"
        actions={
          <>
            <CertificatesToolbar />
            <Link
              href="/dashboard/certificates/templates"
              className="inline-flex h-[44px] items-center gap-2 rounded-full border border-line bg-paper px-5 text-[13px] font-medium text-ink hover:bg-canvas"
            >
              <LayoutTemplate className="h-4 w-4" /> My templates
            </Link>
            <NewCertificateMenu />
          </>
        }
      >
        <RealtimeRefresh subs={[{ table: "eicr_certificates" }]} />
        <CertificatesTable />
      </Page>
    </CertificatesFilterProvider>
  );
}
