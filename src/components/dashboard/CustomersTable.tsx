"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Copy, Trash2 } from "@/lib/icons";
import type { Customer } from "@/lib/customers-types";
import { deleteContact } from "@/app/dashboard/customers/actions";
import { ContextMenu, CMItem, CMSep, RowDots, useContextMenu } from "./ContextMenu";
import { useAuth } from "./AuthProvider";

function gbp(n: number): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    maximumFractionDigits: 0,
  }).format(n);
}

/** Copy an absolute app link to the clipboard (row-menu "Copy link"). */
function copyLink(path: string) {
  void navigator.clipboard?.writeText(window.location.origin + path);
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
  const { isAdmin } = useAuth();
  const [, start] = useTransition();
  const menu = useContextMenu<Customer>();
  const run = (fn: () => Promise<unknown>) =>
    start(async () => {
      await fn();
      router.refresh();
    });

  return (
    <div className="-mx-5">
      {/* -mx-5 offsets the px-5 cells so content aligns to the shared gutter (#15). */}
      <table className="w-full text-left">
        <thead>
          <tr className="text-[12px] text-faint">
            <th className="px-5 py-3 font-medium">Customer</th>
            <th className="hidden px-5 py-3 font-medium md:table-cell">Contact</th>
            <th className="hidden px-5 py-3 font-medium lg:table-cell">Address</th>
            <th className="px-5 py-3 text-right font-medium">Jobs</th>
            {canViewMoney ? (
              <th className="hidden px-5 py-3 text-right font-medium sm:table-cell">Lifetime</th>
            ) : null}
            <th className="w-8 px-2" />
          </tr>
        </thead>
        <tbody>
          {customers.length === 0 ? (
            <tr>
              <td colSpan={6} className="px-5 py-12 text-center text-[13px] text-faint">
                No customers yet.
              </td>
            </tr>
          ) : (
            customers.map((c) => (
              <tr
                key={c.key}
                onClick={() => router.push(`/dashboard/customers/${encodeURIComponent(c.key)}`)}
                onContextMenu={(e) => menu.openAt(e, c)}
                className="group cursor-pointer transition-colors hover:bg-canvas [&>td:first-child]:rounded-l-lg [&>td:last-child]:rounded-r-lg"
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
                <td className="px-2 py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                  <RowDots onOpen={(e) => menu.openAt(e, c)} />
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      {(() => {
        const r = menu.row;
        if (!r) return null;
        return (
          <ContextMenu pos={menu.pos} onClose={menu.close} width={210}>
            <CMItem
              icon={ArrowRight}
              onSelect={() => router.push(`/dashboard/customers/${encodeURIComponent(r.key)}`)}
            >
              Open
            </CMItem>
            <CMItem icon={Copy} onSelect={() => copyLink(`/dashboard/customers/${encodeURIComponent(r.key)}`)}>
              Copy link
            </CMItem>
            {isAdmin && r.contactId ? (
              <>
                <CMSep />
                <CMItem
                  icon={Trash2}
                  danger
                  onSelect={() => {
                    if (confirm("Delete this customer?")) run(() => deleteContact(r.contactId!));
                  }}
                >
                  Delete
                </CMItem>
              </>
            ) : null}
          </ContextMenu>
        );
      })()}
    </div>
  );
}
