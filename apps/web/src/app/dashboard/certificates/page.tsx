import Link from "next/link";
import { LayoutTemplate } from "@/lib/icons";
import { buttonClass } from "@/components/dashboard/Button";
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
        breadcrumb={[{ label: "Workspace" }, { label: "More tools", href: "/dashboard/tools" }, { label: "Certificates" }]}
        title="Certificates"
        actions={
          <>
            <CertificatesToolbar />
            <Link href="/dashboard/certificates/templates" className={buttonClass("utility", "max-md:hidden")}>
              <LayoutTemplate className="h-3.5 w-3.5" /> My templates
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
