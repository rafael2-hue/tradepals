import { getAuthContext } from "@/lib/auth";
import NewQuote from "@/components/dashboard/NewQuote";
import Page from "@/components/dashboard/Page";

export const dynamic = "force-dynamic";

export default async function NewQuotePage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;

  return (
    <Page
      breadcrumb={[{ label: "Tools", href: "/dashboard/tools" }, { label: "New quote" }]}
      title="New quote"
    >
      <div className="max-w-3xl">
        <NewQuote />
      </div>
    </Page>
  );
}
