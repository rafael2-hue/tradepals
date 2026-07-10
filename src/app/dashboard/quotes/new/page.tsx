import { getAuthContext } from "@/lib/auth";
import NewQuote from "@/components/dashboard/NewQuote";
import Page from "@/components/dashboard/Page";

export const dynamic = "force-dynamic";

export default async function NewQuotePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;

  // Pre-fill from an inbound email (WEB-190 → /dashboard/quotes/new?name=&email=&description=).
  const sp = await searchParams;
  const str = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const initial = { name: str(sp.name), email: str(sp.email), description: str(sp.description) };

  return (
    <Page
      breadcrumb={[{ label: "Workspace" }, { label: "Tools", href: "/dashboard/tools" }, { label: "New quote" }]}
      title="New quote"
    >
      <div className="max-w-3xl">
        <NewQuote initial={initial} />
      </div>
    </Page>
  );
}
