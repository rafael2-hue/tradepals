import { getAuthContext } from "@/lib/auth";
import { listQuotes } from "@/lib/quotes";
import QuotesTable from "@/components/dashboard/QuotesTable";

export const dynamic = "force-dynamic";

export default async function QuotesPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const rows = await listQuotes(ctx);

  return (
    <div className="px-6 py-8 sm:px-10 sm:py-10">
      <header className="mb-6">
        <h1 className="text-[26px] font-medium tracking-[-0.02em] text-ink">Quotes</h1>
        <p className="mt-1.5 text-[15px] text-muted">
          Estimates and official quotes across the account. Building/sending from the web is coming next.
        </p>
      </header>

      <QuotesTable rows={rows} />
    </div>
  );
}
