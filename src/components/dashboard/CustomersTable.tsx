"use client";

import { useMemo, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Copy, Trash2, Star, Archive, Link, ArrowUpDown } from "@/lib/icons";
import { deleteContact, duplicateContact, setContactFavourite, setContactArchived } from "@/app/dashboard/customers/actions";
import { RowMenu, RowDots, CMItem, CMSep } from "./ContextMenu";
import { LabelChip } from "./StatusBadge";
import { useAuth } from "./AuthProvider";
import { useCustomersFilter } from "./CustomersFilter";
import DisplayProperties from "./DisplayProperties";
import { useColumnVisibility, type ColumnDef } from "@/lib/use-column-visibility";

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
 * Customers list (WEB-112/113). Sort + tag filter come from CustomersFilter (the
 * header sliders button holds the tag filter; columns sort). Search is the global
 * account search — no per-page search bar (rule #11).
 */
export default function CustomersTable() {
  const router = useRouter();
  const { isAdmin } = useAuth();
  const { sorted, canViewMoney, tag, toggleSort } = useCustomersFilter();
  const [, start] = useTransition();
  const run = (fn: () => Promise<unknown>) =>
    start(async () => {
      await fn();
      router.refresh();
    });

  // Column picker (WEB-179) — value column only exists when the user can see money.
  const columns = useMemo<ColumnDef[]>(
    () => [
      { key: "customer", label: "Customer", always: true },
      { key: "contact", label: "Contact" },
      { key: "address", label: "Address" },
      { key: "jobs", label: "Jobs" },
      ...(canViewMoney ? [{ key: "value", label: "Lifetime value" } as ColumnDef] : []),
    ],
    [canViewMoney],
  );
  const { isVisible, toggle, reset } = useColumnVisibility("customers", columns);

  return (
    <div>
      <div className="mb-3 flex justify-end">
        <DisplayProperties columns={columns} isVisible={isVisible} toggle={toggle} reset={reset} />
      </div>
      {/* -mx-5 offsets the px-5 cells so content aligns to the shared gutter (#15). */}
      <div className="-mx-5">
      <table className="w-full text-left">
        <thead>
          <tr className="text-[12px] text-faint">
            <th className="px-5 py-3 font-medium">
              <button onClick={() => toggleSort("name")} className="flex items-center gap-1 hover:text-ink">
                Customer <ArrowUpDown className="h-3 w-3" />
              </button>
            </th>
            {isVisible("contact") ? <th className="hidden px-5 py-3 font-medium md:table-cell">Contact</th> : null}
            {isVisible("address") ? <th className="hidden px-5 py-3 font-medium lg:table-cell">Address</th> : null}
            {isVisible("jobs") ? (
              <th className="px-5 py-3 text-right font-medium">
                <button onClick={() => toggleSort("jobs")} className="ml-auto flex items-center gap-1 hover:text-ink">
                  Jobs <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
            ) : null}
            {canViewMoney && isVisible("value") ? (
              <th className="hidden px-5 py-3 text-right font-medium sm:table-cell">
                <button onClick={() => toggleSort("value")} className="ml-auto flex items-center gap-1 hover:text-ink">
                  Lifetime <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
            ) : null}
            <th className="w-8 px-2" />
          </tr>
        </thead>
        <tbody>
          {sorted.length === 0 ? (
            <tr>
              <td colSpan={6} className="px-5 py-12 text-center text-[13px] text-faint">
                {tag ? `No customers tagged "${tag}".` : "No customers yet."}
              </td>
            </tr>
          ) : (
            sorted.map((c) => {
              const rowMenu = (
                <>
                  <CMItem icon={ArrowRight} onSelect={() => router.push(`/dashboard/customers/${encodeURIComponent(c.key)}`)}>
                    Open
                  </CMItem>
                  {c.contactId ? (
                    <>
                      <CMSep />
                      <CMItem icon={Star} onSelect={() => run(() => setContactFavourite(c.contactId!, !c.favourite))}>
                        {c.favourite ? "Remove favourite" : "Favourite"}
                      </CMItem>
                      <CMItem icon={Copy} onSelect={() => run(() => duplicateContact(c.contactId!))}>
                        Duplicate
                      </CMItem>
                    </>
                  ) : null}
                  <CMItem icon={Link} onSelect={() => copyLink(`/dashboard/customers/${encodeURIComponent(c.key)}`)}>
                    Copy link
                  </CMItem>
                  {isAdmin && c.contactId ? (
                    <>
                      <CMSep />
                      <CMItem icon={Archive} onSelect={() => run(() => setContactArchived(c.contactId!, true))}>
                        Archive
                      </CMItem>
                      <CMItem
                        icon={Trash2}
                        danger
                        onSelect={() => {
                          if (confirm("Delete this customer?")) run(() => deleteContact(c.contactId!));
                        }}
                      >
                        Delete
                      </CMItem>
                    </>
                  ) : null}
                </>
              );
              return (
                <RowMenu key={c.key} menu={rowMenu} width={210}>
                  <tr
                    onClick={() => router.push(`/dashboard/customers/${encodeURIComponent(c.key)}`)}
                    className="group cursor-pointer transition-colors hover:bg-canvas [&>td:first-child]:rounded-l-lg [&>td:last-child]:rounded-r-lg"
                  >
                    <td className="px-5 py-3.5 text-[13px] text-ink">
                      <span>{c.name}</span>
                      {(c.tags ?? []).length ? (
                        <span className="mt-1 flex flex-wrap gap-1">
                          {(c.tags ?? []).map((t) => (
                            <LabelChip key={t} name={t} size="sm" />
                          ))}
                        </span>
                      ) : null}
                    </td>
                    {isVisible("contact") ? (
                      <td className="hidden px-5 py-3.5 text-[13px] text-muted md:table-cell">{c.email || c.phone || "—"}</td>
                    ) : null}
                    {isVisible("address") ? (
                      <td className="hidden px-5 py-3.5 text-[13px] text-muted lg:table-cell">{c.address || "—"}</td>
                    ) : null}
                    {isVisible("jobs") ? (
                      <td className="px-5 py-3.5 text-right text-[13px] text-ink">{c.jobCount}</td>
                    ) : null}
                    {canViewMoney && isVisible("value") ? (
                      <td className="hidden px-5 py-3.5 text-right text-[13px] text-ink sm:table-cell">
                        {c.lifetimeValue ? gbp(c.lifetimeValue) : "—"}
                      </td>
                    ) : null}
                    <td className="px-2 py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                      <RowDots menu={rowMenu} />
                    </td>
                  </tr>
                </RowMenu>
              );
            })
          )}
        </tbody>
      </table>
      </div>
    </div>
  );
}
