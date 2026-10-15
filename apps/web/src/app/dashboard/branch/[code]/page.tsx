import { getAuthContext } from "@/lib/auth";
import Page from "@/components/dashboard/Page";
import BranchSettings from "@/components/dashboard/BranchSettings";
import { OrderPartsButton, YourOrders } from "@/components/dashboard/BranchOrders";
import { getBranchForJoin, getMyOrders } from "../actions";

export const dynamic = "force-dynamic";

/**
 * Where the QR on a branch's counter poster lands (founder, 14 Oct 2026):
 * app.tradepals.co/dashboard/branch/<code>. Signed out, the proxy sends them to sign
 * up and straight back here. Once joined, it's where they order parts for collection.
 */
export default async function JoinBranchPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const found = await getBranchForJoin(code);
  const orders = found?.link ? await getMyOrders(found.branch.id) : [];

  return (
    <Page
      breadcrumb={[{ label: "Workspace" }, { label: "Your branch", href: "/dashboard/branch" }, { label: found?.branch.name ?? "Branch" }]}
      title={found?.branch.name ?? "Branch"}
      actions={found?.link ? <OrderPartsButton branches={[found.link]} /> : undefined}
    >
      <div className="space-y-12 pt-2">
        {found?.link ? <YourOrders orders={orders} /> : null}
        {found ? (
          <BranchSettings branch={found.branch} link={found.link} />
        ) : (
          <p className="text-[14px] text-muted">That branch isn&apos;t on TradePals. Check the QR code, or ask at the counter.</p>
        )}
      </div>
    </Page>
  );
}
