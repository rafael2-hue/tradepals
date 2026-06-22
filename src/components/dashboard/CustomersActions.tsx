"use client";

import { SlidersHorizontal, Download } from "lucide-react";
import { Menu, MenuButton, MenuItems } from "./Menu";
import type { Customer } from "@/lib/customers-types";

/** Customers header View/Display cluster (WEB-113) — Export lives here, not inline. */
export default function CustomersActions({
  customers,
  canViewMoney,
}: {
  customers: Customer[];
  canViewMoney: boolean;
}) {
  function exportCsv() {
    const headers = ["Name", "Email", "Phone", "Address", "Jobs", "Lifetime value"];
    const lines = customers.map((c) =>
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
    <Menu>
      <MenuButton
        title="View options"
        aria-label="View options"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-paper text-muted shadow-button transition-colors hover:text-ink data-[open]:text-brand-600"
      >
        <SlidersHorizontal className="h-4 w-4" strokeWidth={2} />
      </MenuButton>
      <MenuItems align="end" width={200}>
        <button
          onClick={exportCsv}
          className="flex w-full items-center gap-2.5 px-4 py-2.5 text-[13px] text-muted hover:bg-canvas hover:text-ink"
        >
          <Download className="h-4 w-4" strokeWidth={2} /> Export CSV
        </button>
      </MenuItems>
    </Menu>
  );
}
