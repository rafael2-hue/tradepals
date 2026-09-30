import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** Home was removed (WEB-465) — the section is retired and this route now redirects
 *  to Inbox (the landing surface). The old Home launcher component (HomeLauncher)
 *  is kept in the tree, unused, so Home can be revisited if customers ask for it. */
export default function DashboardHomeRedirect() {
  redirect("/dashboard"); // the package-aware landing
}
