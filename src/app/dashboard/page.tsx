import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** The default landing is now the Home launcher (WEB-451) — a PostHog-style
 *  command bar + quick actions + recents. (Superseded WEB-82's Inbox landing.)
 *  It's still a workflow tool, not a money dashboard — Home is a launcher, not KPIs. */
export default function DashboardHome() {
  redirect("/dashboard/home");
}
