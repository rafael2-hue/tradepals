"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import type { Customer } from "@/lib/customers-types";

/**
 * Customers list filter/sort state (WEB-245) — shared between the header filter
 * button (CustomersActions) and the table (CustomersTable), mirroring JobsFilter.
 * Search is the global account search, not per-page (design rule #11).
 */
type SortKey = "name" | "jobs" | "value";

type CustomersFilterValue = {
  customers: Customer[];
  sorted: Customer[];
  allTags: string[];
  tag: string | null;
  setTag: (t: string | null) => void;
  sort: { key: SortKey; dir: 1 | -1 };
  toggleSort: (k: SortKey) => void;
  canViewMoney: boolean;
};

const Ctx = createContext<CustomersFilterValue | null>(null);

export function useCustomersFilter(): CustomersFilterValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useCustomersFilter must be used within CustomersFilterProvider");
  return v;
}

export function CustomersFilterProvider({
  customers,
  canViewMoney,
  children,
}: {
  customers: Customer[];
  canViewMoney: boolean;
  children: ReactNode;
}) {
  const [tag, setTag] = useState<string | null>(null);
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "name", dir: 1 });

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

  function toggleSort(k: SortKey) {
    setSort((s) => (s.key === k ? { key: k, dir: (s.dir * -1) as 1 | -1 } : { key: k, dir: k === "name" ? 1 : -1 }));
  }

  return (
    <Ctx.Provider value={{ customers, sorted, allTags, tag, setTag, sort, toggleSort, canViewMoney }}>
      {children}
    </Ctx.Provider>
  );
}
