/**
 * Client-safe jobs types + constants (WEB-38). Kept separate from `lib/jobs.ts`
 * so client components (JobsTable, JobActions) can import these without pulling
 * the server-only Supabase client into the browser bundle.
 */

export type JobStatus = "new" | "quoted" | "invoiced" | "paid";

export const JOB_STATUS_META: Record<JobStatus, { label: string; tone: string }> = {
  new: { label: "New", tone: "bg-amber-50 text-amber-700" },
  quoted: { label: "Quoted", tone: "bg-amber-50 text-amber-700" },
  invoiced: { label: "Invoiced", tone: "bg-brand-50 text-brand-700" },
  paid: { label: "Paid", tone: "bg-green-50 text-green-700" },
};

export type JobRow = {
  id: string;
  customer: string;
  address: string;
  status: JobStatus;
  paid: boolean;
  value: number;
  assignedTo: string | null;
  assignedName: string;
  source: string;
  createdAt: string | null;
  scheduledAt: string | null;
};

export type StaffLite = { id: string; name: string; isSelf: boolean };

export type JobDetail = {
  id: string;
  customer: string;
  phone: string | null;
  email: string | null;
  address: string;
  status: JobStatus;
  completed: boolean;
  value: number;
  source: string;
  createdAt: string | null;
  assignedTo: string | null;
  electricianId: string;
  lat: number | null;
  lng: number | null;
  notes: string[];
  description: string | null;
  jobSummary: string | null;
  priority: string | null;
  targetDate: string | null;
  scheduledAt: string | null;
  labels: string[];
  photos: string[];
};

export type JobEvent = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  occurredAt: string;
};

export type LinkedCert = { id: string; type: string; status: string | null };

export function deriveStatus(j: {
  payment_status: string | null;
  invoice_status: string | null;
  quote_stage: string | null;
  official_quote: unknown | null;
}): JobStatus {
  if (j.payment_status === "paid" || j.invoice_status === "paid") return "paid";
  if (j.invoice_status === "sent") return "invoiced";
  if (j.quote_stage === "final" || j.official_quote != null) return "quoted";
  return "new";
}
