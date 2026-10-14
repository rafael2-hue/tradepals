import { getAuthContext } from "@/lib/auth";
import Page from "@/components/dashboard/Page";
import BranchSettings from "@/components/dashboard/BranchSettings";
import { getBranchForJoin } from "../actions";

export const dynamic = "force-dynamic";

/**
 * Where the QR on a branch's counter poster lands (founder, 14 Oct 2026):
 * app.tradepals.co/dashboard/branch/<code>. Signed out, the proxy sends them to sign
 * in and straight back here.
 */
export default async function JoinBranchPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const found = await getBranchForJoin(code);

  return (
    <Page
      breadcrumb={[{ label: "Workspace" }, { label: "Your branch", href: "/dashboard/branch" }, { label: found?.branch.name ?? "Branch" }]}
      title={found?.branch.name ?? "Branch"}
    >
      <div className="pt-2">
        {found ? (
          <BranchSettings branch={found.branch} link={found.link} />
        ) : (
          <p className="text-[14px] text-muted">That branch isn&apos;t on TradePals. Check the QR code, or ask at the counter.</p>
        )}
      </div>
    </Page>
  );
}
