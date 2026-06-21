import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getAuthContext } from "@/lib/auth";
import CustomerForm from "@/components/dashboard/CustomerForm";

export const dynamic = "force-dynamic";

export default async function NewCustomerPage() {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;

  return (
    <div className="px-4 py-5 sm:px-6 lg:h-[100dvh] lg:overflow-y-auto lg:p-6">
      <Link href="/dashboard/customers" className="inline-flex items-center gap-1.5 text-[14px] text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Customers
      </Link>
      <header className="mb-6 mt-4">
        <h1 className="text-[26px] font-medium tracking-[-0.02em] text-ink">New customer</h1>
        <p className="mt-1.5 text-[15px] text-muted">Add a customer to your CRM. You can attach jobs and quotes to them later.</p>
      </header>

      <div className="max-w-2xl">
        <CustomerForm />
      </div>
    </div>
  );
}
