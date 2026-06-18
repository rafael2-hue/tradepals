"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Download } from "lucide-react";
import type { Customer } from "@/lib/customers-types";

function gbp(n: number): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    maximumFractionDigits: 0,
  }).format(n);
}

export default function CustomersTable({
  customers,
  canViewMoney,
}: {
  customers: Customer[];
  canViewMoney: boolean;
}) {
  const router = useRouter();
  const [q, setQ] = useState("");

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return customers;
    return customers.filter((c) =>
      `${c.name} ${c.email ?? ""} ${c.phone ?? ""} ${c.address}`.toLowerCase().includes(term),
    );
  }, [customers, q]);

  function exportCsv() {
    const headers = ["Name", "Email", "Phone", "Address", "Jobs", "Lifetime value"];
    const lines = filtered.map((c) =>
      [c.name, c.email ?? "", c.phone ?? "", c.address, c.jobCount, canViewMoney ? c.lifetimeValue : ""]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(","),
    );
    const csv = [headers.join(","), ...lines].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "customers.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="flex items-center gap-2 rounded-full border border-line bg-paper px-3.5 py-2 focus-within:border-brand-400">
          <Search className="h-4 w-4 text-faint" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, email, phone, address"
            className="w-64 bg-transparent text-[14px] text-ink outline-none placeholder:text-faint"
          />
        </div>
        <button
          onClick={exportCsv}
          className="ml-auto flex items-center gap-2 rounded-full border border-line bg-paper px-3.5 py-2 text-[13px] font-medium text-muted hover:bg-canvas hover:text-ink"
        >
          <Download className="h-4 w-4" />
          Export
        </button>
      </div>

      <div className="mt-4 overflow-hidden rounded-[26px] border border-line bg-paper shadow-soft">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-line text-[12px] uppercase tracking-wide text-faint">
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
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-12 text-center text-[14px] text-faint">
                  No customers yet.
                </td>
              </tr>
            ) : (
              filtered.map((c) => (
                <tr
                  key={c.key}
                  onClick={() => router.push(`/dashboard/customers/${encodeURIComponent(c.key)}`)}
                  className="cursor-pointer border-b border-line transition-colors last:border-0 hover:bg-canvas"
                >
                  <td className="px-5 py-3.5 text-[15px] text-ink">{c.name}</td>
                  <td className="hidden px-5 py-3.5 text-[14px] text-muted md:table-cell">
                    {c.email || c.phone || "—"}
                  </td>
                  <td className="hidden px-5 py-3.5 text-[14px] text-muted lg:table-cell">
                    {c.address || "—"}
                  </td>
                  <td className="px-5 py-3.5 text-right text-[15px] text-ink">{c.jobCount}</td>
                  {canViewMoney ? (
                    <td className="hidden px-5 py-3.5 text-right text-[15px] text-ink sm:table-cell">
                      {c.lifetimeValue ? gbp(c.lifetimeValue) : "—"}
                    </td>
                  ) : null}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <p className="mt-3 text-[13px] text-faint">
        {filtered.length} of {customers.length} {customers.length === 1 ? "customer" : "customers"}
      </p>
    </div>
  );
}
