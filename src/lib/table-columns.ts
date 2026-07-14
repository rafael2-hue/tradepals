import type { ColumnDef } from "@/lib/use-column-visibility";

/**
 * Column definitions shared between a table and its toolbar's "Show columns" popover
 * (WEB-418). Defining them here (one place) lets both the table body and the header
 * sliders toggle read the identical set, so the Display options can't drift.
 *
 * Type-only import of `ColumnDef` (erased at build) — this module carries no client
 * runtime, so it's safe to import from either server or client components.
 */

/** Jobs default columns in the mock's exact order (WEB-418):
 *  Job → Customer → Address → Status → Scheduled → Value → Assignee.
 *  Value is money-gated; Assignee is admin-gated (WEB-413 permission model). */
export function jobsColumns(isAdmin: boolean, canViewMoney: boolean): ColumnDef[] {
  return [
    { key: "job", label: "Job", always: true },
    { key: "customer", label: "Customer" },
    { key: "address", label: "Address" },
    { key: "status", label: "Status" },
    { key: "scheduled", label: "Scheduled" },
    ...(canViewMoney ? [{ key: "value", label: "Value" } as ColumnDef] : []),
    ...(isAdmin ? [{ key: "assigned", label: "Assignee" } as ColumnDef] : []),
  ];
}

/** Customers default columns — Lifetime value is money-gated. */
export function customersColumns(canViewMoney: boolean): ColumnDef[] {
  return [
    { key: "customer", label: "Customer", always: true },
    { key: "contact", label: "Contact" },
    { key: "address", label: "Address" },
    { key: "jobs", label: "Jobs" },
    ...(canViewMoney ? [{ key: "value", label: "Lifetime value" } as ColumnDef] : []),
  ];
}

/** Projects default columns. */
export const PROJECT_COLUMNS: ColumnDef[] = [
  { key: "project", label: "Project", always: true },
  { key: "customer", label: "Customer" },
  { key: "status", label: "Status" },
  { key: "jobs", label: "Jobs" },
  { key: "members", label: "Members" },
  { key: "updated", label: "Updated" },
];
