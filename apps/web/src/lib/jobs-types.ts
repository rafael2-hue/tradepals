/**
 * Client-safe jobs types + constants (WEB-38). Kept separate from `lib/jobs.ts`
 * so client components (JobsTable, JobActions) can import these without pulling
 * the server-only Supabase client into the browser bundle.
 */

import type { StatusKind } from "@/lib/status";
import {
  Circle,
  FileText,
  Calendar,
  Truck,
  MapPin,
  Wrench,
  Hourglass,
  CheckCircle,
  Receipt,
  Wallet,
  XCircle,
  type LucideIcon,
} from "@/lib/icons";

/** Real-world, settable job stage (WEB-188) — stored in jobs.work_status. */
export type JobStatus =
  | "new"
  | "quoted"
  | "scheduled"
  | "on_the_way"
  | "on_site"
  | "in_progress"
  | "awaiting_parts"
  | "completed"
  | "invoiced"
  | "paid"
  | "cancelled";

export const JOB_STATUS_META: Record<JobStatus, { label: string; kind: StatusKind; icon: LucideIcon; tint: string }> = {
  new:            { label: "New",            kind: "todo",        icon: Circle,      tint: "text-zinc-400" },
  quoted:         { label: "Quoted",         kind: "in_progress", icon: FileText,    tint: "text-zinc-500" },
  scheduled:      { label: "Scheduled",      kind: "in_progress", icon: Calendar,    tint: "text-zinc-500" },
  on_the_way:     { label: "On the way",     kind: "in_progress", icon: Truck,       tint: "text-amber-500" },
  on_site:        { label: "On site",        kind: "in_progress", icon: MapPin,      tint: "text-amber-500" },
  in_progress:    { label: "In progress",    kind: "in_progress", icon: Wrench,      tint: "text-amber-500" },
  awaiting_parts: { label: "Awaiting parts", kind: "backlog",     icon: Hourglass,   tint: "text-zinc-400" },
  completed:      { label: "Completed",      kind: "done",        icon: CheckCircle, tint: "text-green-600" },
  invoiced:       { label: "Invoiced",       kind: "in_review",   icon: Receipt,     tint: "text-green-600" },
  paid:           { label: "Paid",           kind: "done",        icon: Wallet,      tint: "text-green-600" },
  cancelled:      { label: "Cancelled",      kind: "cancelled",   icon: XCircle,     tint: "text-zinc-400" },
};

/** Pipeline order (board columns, filter order). Cancelled sits last (off-pipeline). */
export const JOB_STATUS_ORDER: JobStatus[] = [
  "new", "quoted", "scheduled", "on_the_way", "on_site", "in_progress", "awaiting_parts", "completed", "invoiced", "paid", "cancelled",
];

/** Statuses a user can pick — money stages (invoiced/paid) only with money access. */
export function pickableStatuses(canViewMoney: boolean): JobStatus[] {
  return JOB_STATUS_ORDER.filter((s) => canViewMoney || (s !== "invoiced" && s !== "paid"));
}

export type JobRow = {
  id: string;
  jobSummary: string; // the job's one-line title (WEB-187) — "" if none
  customer: string;
  address: string;
  status: JobStatus;
  paid: boolean;
  value: number;
  assignedTo: string | null;
  assignedName: string;
  assignedAvatar: string | null; // WEB-177 — assignee profile photo
  source: string;
  createdAt: string | null;
  scheduledAt: string | null;
  estimatedDuration: number; // minutes (WEB-203), default 60
  // Quick-edit fields (WEB-178) — read from the active quote JSONB for the row menu.
  priority: string | null;
  targetDate: string | null;
  labels: string[];
  favourite: boolean; // WEB-251
};

export type StaffLite = { id: string; name: string; isSelf: boolean; avatarUrl?: string | null };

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
  estimatedDuration: number; // minutes (WEB-203)
  labels: string[];
  photos: string[];
  proofOfWork: ProofEntry[]; // WEB-216
  projectId: string | null; // WEB-222 — linked project, if any
};

/** A "Proof of work" entry on a job (WEB-216): before/after photos + a caption. */
export type ProofEntry = {
  id: string;
  caption: string;
  createdAt: string;
  beforePath: string | null;
  afterPath: string | null;
  beforeUrl: string | null; // signed for display (server-generated)
  afterUrl: string | null;
};

export type JobEvent = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  occurredAt: string;
};

export type LinkedCert = { id: string; type: string; status: string | null };

/**
 * The status to display (WEB-188): the stored work_status, except a money-settled
 * "paid" always wins (covers payment paths that don't route through a web action,
 * e.g. the Stripe webhook). Everything up to Paid is the settable work_status.
 */
export function effectiveStatus(j: {
  work_status?: string | null;
  payment_status: string | null;
  invoice_status: string | null;
}): JobStatus {
  const ws = (j.work_status as JobStatus) || "new";
  if ((j.payment_status === "paid" || j.invoice_status === "paid") && ws !== "cancelled") return "paid";
  return ws;
}
