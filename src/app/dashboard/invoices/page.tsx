import { redirect } from "next/navigation";
import { requireTabAccess } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** Invoices are a Pipeline stage now (WEB-74) — gate on view_financials, then
 *  send old links to that stage view. The invoice builder + detail live on at
 *  /dashboard/invoices/new and /[id]. */
export default async function InvoicesPage() {
  await requireTabAccess("/dashboard/invoices");
  redirect("/dashboard/jobs?status=invoiced");
}
