/** Client-safe invoice types (WEB-40). */
export type InvoiceStatus = "unpaid" | "invoiced" | "paid" | "refunded";

export const INVOICE_STATUS_META: Record<InvoiceStatus, { label: string; tone: string }> = {
  unpaid: { label: "Unpaid", tone: "bg-amber-50 text-amber-700" },
  invoiced: { label: "Invoiced", tone: "bg-brand-50 text-brand-700" },
  paid: { label: "Paid", tone: "bg-green-50 text-green-700" },
  refunded: { label: "Refunded", tone: "bg-canvas text-faint" },
};

export type InvoiceRow = {
  id: string;
  customer: string;
  amount: number;
  commission: number;
  status: InvoiceStatus;
  payUrl: string | null;
  date: string | null;
};
