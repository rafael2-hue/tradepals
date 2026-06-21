import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getAuthContext, requireTabAccess } from "@/lib/auth";
import NewInvoice from "@/components/dashboard/NewInvoice";

export const dynamic = "force-dynamic";

export default async function NewInvoicePage() {
  await requireTabAccess("/dashboard/invoices");
  const { ctx } = await getAuthContext();
  if (!ctx) return null;

  return (
    <div className="px-4 py-5 sm:px-6 lg:h-[100dvh] lg:overflow-y-auto lg:p-6">
      <Link href="/dashboard/invoices" className="inline-flex items-center gap-1.5 text-[14px] text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Invoices
      </Link>
      <header className="mb-6 mt-4">
        <h1 className="text-[26px] font-medium tracking-[-0.02em] text-ink">New invoice</h1>
        <p className="mt-1.5 text-[15px] text-muted">Raise an invoice — describe the work or record a voice note, then send.</p>
      </header>

      <div className="max-w-3xl">
        <NewInvoice />
      </div>
    </div>
  );
}
