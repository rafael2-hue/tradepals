import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** Canonical post-login landing (WEB-465): Inbox. Home was removed, so `/dashboard`
 *  is the single redirect point every post-login destination (login / signup /
 *  onboarding / auth callback all target `/dashboard`) resolves through — change the
 *  landing here and everywhere follows. SPARK now opens from the sidebar launcher. */
export default function DashboardIndex() {
  redirect("/dashboard/inbox");
}
