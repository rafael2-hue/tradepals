import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth";
import { deriveAccess } from "@/lib/access";
import { getDashboardData, type PipelineKey } from "@/lib/dashboard-stats";
import HomeLauncher, { type HomeRecent } from "@/components/dashboard/HomeLauncher";

export const dynamic = "force-dynamic";

const STATUS_LABEL: Record<PipelineKey, string> = {
  new: "New",
  quoted: "Quoted",
  invoiced: "Invoiced",
  paid: "Paid",
};

/**
 * Home launcher page (WEB-451) — the default landing after login. Renders inside
 * the AppShell canvas. Access-gates the quick-action chips (an employee with certs
 * on sees only "New certificate", etc.) and feeds live Recents; Pinned/Starred are
 * empty-state for now (no pins backend yet — follow-up).
 */
export default async function HomePage() {
  const { ctx } = await getAuthContext();
  if (!ctx) redirect("/login");

  const access = deriveAccess(ctx);
  const chipKeys = [
    access.can("create_quotes") && "quote",
    access.can("view_financials") && "invoice",
    access.can("use_certificates") && "cert",
    access.isAdmin && "jobs",
    access.isAdmin && "customers",
    access.isAdmin && "reports",
  ].filter((k): k is string => typeof k === "string");

  let recents: HomeRecent[] = [];
  try {
    const data = await getDashboardData(ctx);
    recents = data.recent.slice(0, 6).map((r) => ({
      id: r.id,
      customer: r.customer || "Untitled job",
      statusLabel: STATUS_LABEL[r.status],
      href: `/dashboard/jobs/${r.id}`,
    }));
  } catch {
    recents = []; // degrade gracefully — the launcher still works without recents
  }

  const firstName = (ctx.contactName || ctx.email || "there").trim().split(/\s+/)[0];

  return <HomeLauncher firstName={firstName} chipKeys={chipKeys} recents={recents} />;
}
