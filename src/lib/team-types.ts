/** Client-safe team/staff types (WEB-35). Mirrors the app's `src/lib/staff.ts`. */
export type StaffRole = "owner" | "admin" | "employee";

export type StaffMember = {
  id: string;
  contact_name: string;
  email: string;
  account_role: StaffRole;
  /** SPT-387 — per-member capability grants (employees only). */
  permissions: Record<string, boolean> | null;
  avatar_url?: string | null; // WEB-177 — personal profile photo
  is_self: boolean;
};

export type StaffInvite = {
  id: string;
  email: string;
  role: "admin" | "employee";
  created_at: string;
  expires_at: string;
};

/**
 * Staff oversight presence (WEB-130). Derived web-side from job assignment — the
 * member's most recent active (not-completed) assigned job is their "current job".
 * True live presence (travelling / off), a last-active heartbeat and GPS are
 * captured mobile-side and land later (SPT companion).
 */
export type StaffPresence = {
  currentJob: { id: string; customer: string } | null;
};

/**
 * SPT-387 capabilities an admin can grant an individual employee. Owner/admin
 * implicitly have ALL of these; employees start with none. Keep in lockstep
 * with the app's STAFF_CAPABILITIES + migration 050's set_staff_permission().
 */
export type StaffCapability =
  | "view_financials"
  | "view_payouts"
  | "pass_leads"
  | "train_ai"
  | "invoice_branding"
  | "bank_details"
  | "accounting"
  | "cert_templates";

export const STAFF_CAPABILITIES: { key: StaffCapability; label: string; description: string }[] = [
  { key: "view_financials", label: "Financial summary", description: "See the money totals on the dashboard" },
  { key: "view_payouts", label: "Payouts", description: "View account payouts" },
  { key: "pass_leads", label: "Pass leads", description: "Refer jobs + use the Network tab" },
  { key: "train_ai", label: "Train Your AI", description: "Edit pricing + AI training" },
  { key: "invoice_branding", label: "Invoice branding", description: "Edit invoice branding" },
  { key: "bank_details", label: "Bank details", description: "View + edit bank details" },
  { key: "accounting", label: "Accounting", description: "Connect Xero / QuickBooks / FreeAgent" },
  { key: "cert_templates", label: "Cert templates", description: "Manage certificate templates" },
];

export const ROLE_META: Record<StaffRole, { label: string; tone: string }> = {
  owner: { label: "Owner", tone: "bg-brand-50 text-brand-700" },
  admin: { label: "Admin", tone: "bg-violet-50 text-violet-700" },
  employee: { label: "Employee", tone: "bg-canvas text-muted" },
};
