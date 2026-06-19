import Link from "next/link";
import { Plus } from "lucide-react";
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
      <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-medium tracking-[-0.02em] text-ink">Quotes</h1>
          <p className="mt-1.5 text-[15px] text-muted">Estimates and official quotes across the account.</p>
        </div>
        <Link
          href="/dashboard/quotes/new"
          className="inline-flex h-[44px] items-center gap-2 rounded-full bg-brand-500 px-5 text-[14px] font-medium text-white hover:bg-brand-600"
        >
          <Plus className="h-4 w-4" /> New quote
        </Link>
      </header>

      <QuotesTable rows={rows} />
    </div>
  );
}
