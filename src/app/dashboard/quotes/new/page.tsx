import { getAuthContext, requireTabAccess } from "@/lib/auth";
import NewQuote from "@/components/dashboard/NewQuote";
import { ToolAssistProvider } from "@/components/dashboard/ToolAssist";

export const dynamic = "force-dynamic";

export default async function NewQuotePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireTabAccess("/dashboard/quotes"); // WEB-413 — the Quote tool needs create_quotes
  const { ctx } = await getAuthContext();
  if (!ctx) return null;

  // Pre-fill from an inbound email (WEB-190 → /dashboard/quotes/new?name=&email=&description=).
  const sp = await searchParams;
  const str = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const initial = { name: str(sp.name), email: str(sp.email), description: str(sp.description) };

  // NewQuote owns its <Page> so "Create quote" sits in the header cluster (rule #16).
  return (
    <ToolAssistProvider>
      <NewQuote initial={initial} />
    </ToolAssistProvider>
  );
}
