import { getAuthContext } from "@/lib/auth";
import Page from "@/components/dashboard/Page";
import BranchSettings from "@/components/dashboard/BranchSettings";
import { OrderPartsButton, YourOrders } from "@/components/dashboard/BranchOrders";
import { getMyOrders, listMyBranches } from "./actions";

export const dynamic = "force-dynamic";

/** The branches this account collects parts from (founder, 14 Oct 2026): order parts,
 *  see where each order is up to, and each branch's settings. */
export default async function YourBranchPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const [links, orders] = await Promise.all([listMyBranches(), getMyOrders()]);

  return (
    <Page
      breadcrumb={[{ label: "Workspace" }, { label: "Your branch" }]}
      title="Your branch"
      actions={links.length ? <OrderPartsButton branches={links} /> : undefined}
    >
      {links.length ? (
        <div className="space-y-12 pt-2">
          <YourOrders orders={orders} showBranch={links.length > 1} />
          {links.map((l) => (
            <BranchSettings key={l.id} branch={l} link={l} />
          ))}
        </div>
      ) : (
        <p className="max-w-[480px] pt-2 text-[14px] text-muted">
          Scan the TradePals QR code at your branch&apos;s counter to connect it. Then you can order any job&apos;s parts for
          collection, ready when you arrive.
        </p>
      )}
    </Page>
  );
}
