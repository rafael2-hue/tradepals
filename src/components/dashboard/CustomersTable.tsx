"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Copy, Trash2, Star, Archive, Link, ArrowUpDown } from "@/lib/icons";
import type { Customer } from "@/lib/customers-types";
import { deleteContact, duplicateContact, setContactFavourite, setContactArchived } from "@/app/dashboard/customers/actions";
import { RowMenu, RowDots, CMItem, CMSep } from "./ContextMenu";
import { LabelChip } from "./StatusBadge";
import { useAuth } from "./AuthProvider";

type SortKey = "name" | "jobs" | "value";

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
  const run = (fn: () => Promise<unknown>) =>
    start(async () => {
      await fn();
      router.refresh();
    });

  // Sort + tag filter (WEB-245). Search is the global account search, not per-page.
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "name", dir: 1 });
  const [tag, setTag] = useState<string | null>(null);

  const allTags = useMemo(
    () => [...new Set(customers.flatMap((c) => c.tags ?? []))].sort((a, b) => a.localeCompare(b)),
    [customers],
  );

  const sorted = useMemo(() => {
    const list = tag ? customers.filter((c) => (c.tags ?? []).includes(tag)) : customers;
    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sort.key === "jobs") cmp = a.jobCount - b.jobCount;
      else if (sort.key === "value") cmp = a.lifetimeValue - b.lifetimeValue;
      else cmp = a.name.localeCompare(b.name);
      return cmp * sort.dir;
    });
  }, [customers, tag, sort]);

  function toggleSort(key: SortKey) {
    setSort((s) => (s.key === key ? { key, dir: (s.dir * -1) as 1 | -1 } : { key, dir: key === "name" ? 1 : -1 }));
  }

  return (
    <div>
      {allTags.length > 0 ? (
        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setTag(null)}
            className={`rounded-full border px-2.5 py-1 text-[12px] font-medium transition-colors ${
              tag === null ? "border-ink bg-ink text-white" : "border-line text-muted hover:bg-canvas hover:text-ink"
            }`}
          >
            All
          </button>
          {allTags.map((t) => (
            <button
              key={t}
              onClick={() => setTag(tag === t ? null : t)}
              className={`rounded-full border px-2.5 py-1 text-[12px] font-medium transition-colors ${
                tag === t ? "border-ink bg-ink text-white" : "border-line text-muted hover:bg-canvas hover:text-ink"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      ) : null}

      <div className="-mx-5">
      {/* -mx-5 offsets the px-5 cells so content aligns to the shared gutter (#15). */}
      <table className="w-full text-left">
        <thead>
          <tr className="text-[12px] text-faint">
            <th className="px-5 py-3 font-medium">
              <button onClick={() => toggleSort("name")} className="flex items-center gap-1 hover:text-ink">
                Customer <ArrowUpDown className="h-3 w-3" />
              </button>
            </th>
            <th className="hidden px-5 py-3 font-medium md:table-cell">Contact</th>
            <th className="hidden px-5 py-3 font-medium lg:table-cell">Address</th>
            <th className="px-5 py-3 text-right font-medium">
              <button onClick={() => toggleSort("jobs")} className="ml-auto flex items-center gap-1 hover:text-ink">
                Jobs <ArrowUpDown className="h-3 w-3" />
              </button>
            </th>
            {canViewMoney ? (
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
                  <CMItem
                    icon={ArrowRight}
                    onSelect={() => router.push(`/dashboard/customers/${encodeURIComponent(c.key)}`)}
                  >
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
