/** Client-safe invoice types (WEB-40). */
import type { StatusKind } from "@/lib/status";

export type InvoiceStatus = "unpaid" | "invoiced" | "paid" | "refunded";

export const INVOICE_STATUS_META: Record<InvoiceStatus, { label: string; kind: StatusKind }> = {
  unpaid: { label: "Unpaid", kind: "todo" },
  invoiced: { label: "Invoiced", kind: "in_progress" },
  paid: { label: "Paid", kind: "done" },
  refunded: { label: "Refunded", kind: "cancelled" },
};

export type InvoiceRow = {
  id: string;
  customer: string;
  amount: number;
  commission: number;
  status: InvoiceStatus;
  payUrl: string | null;
  date: string | null;
  /** When the invoice was paid (payments.paid_at). Null unless status === "paid". */
  paidAt: string | null;
};
