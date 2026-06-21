import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** No Home dashboard (WEB-82) — TradePals is a workflow tool, so the landing is
 *  the Inbox, not a money/overview screen. */
export default function DashboardHome() {
  redirect("/dashboard/inbox");
}
