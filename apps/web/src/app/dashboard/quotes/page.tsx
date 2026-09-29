import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** Quotes are a Pipeline stage now (WEB-74) — send old links to that stage view.
 *  The quote builder + detail live on at /dashboard/quotes/new and /[id]. */
export default function QuotesPage() {
  redirect("/dashboard/jobs?status=quoted");
}
