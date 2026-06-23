"use client";

import { useRouter } from "next/navigation";
import type { Customer } from "@/lib/customers-types";

function gbp(n: number): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    maximumFractionDigits: 0,
  }).format(n);
}

/**
 * Customers list — just the table (WEB-112/113): no inline search or toolbar.
 * Search is the global account search; Export lives in the header View menu.
 */
export default function CustomersTable({
  customers,
  canViewMoney,
}: {
  customers: Customer[];
  canViewMoney: boolean;
}) {
  const router = useRouter();

  return (
    {/* -mx-5 offsets the cells' px-5 so the first/last column content aligns to the
        shared gutter (CLAUDE.md #15); hover rows bleed to the canvas edge. */}
    <div className="-mx-5">
      <table className="w-full text-left">
        <thead>
          <tr className="text-[12px] uppercase tracking-wide text-faint">
            <th className="px-5 py-3 font-medium">Customer</th>
            <th className="hidden px-5 py-3 font-medium md:table-cell">Contact</th>
            <th className="hidden px-5 py-3 font-medium lg:table-cell">Address</th>
            <th className="px-5 py-3 text-right font-medium">Jobs</th>
            {canViewMoney ? (
              <th className="hidden px-5 py-3 text-right font-medium sm:table-cell">Lifetime</th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {customers.length === 0 ? (
            <tr>
              <td colSpan={5} className="px-5 py-12 text-center text-[13px] text-faint">
                No customers yet.
              </td>
            </tr>
          ) : (
            customers.map((c) => (
              <tr
                key={c.key}
                onClick={() => router.push(`/dashboard/customers/${encodeURIComponent(c.key)}`)}
                className="cursor-pointer transition-colors hover:bg-canvas [&>td:first-child]:rounded-l-lg [&>td:last-child]:rounded-r-lg"
              >
                <td className="px-5 py-3.5 text-[13px] text-ink">{c.name}</td>
                <td className="hidden px-5 py-3.5 text-[13px] text-muted md:table-cell">
                  {c.email || c.phone || "—"}
                </td>
                <td className="hidden px-5 py-3.5 text-[13px] text-muted lg:table-cell">
                  {c.address || "—"}
                </td>
                <td className="px-5 py-3.5 text-right text-[13px] text-ink">{c.jobCount}</td>
                {canViewMoney ? (
                  <td className="hidden px-5 py-3.5 text-right text-[13px] text-ink sm:table-cell">
                    {c.lifetimeValue ? gbp(c.lifetimeValue) : "—"}
                  </td>
                ) : null}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
