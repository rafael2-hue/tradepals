/** Client-safe team/staff types (WEB-35). Mirrors the app's `src/lib/staff.ts`. */
export type StaffRole = "owner" | "admin" | "employee";

export type StaffMember = {
  id: string;
  contact_name: string;
  email: string;
  account_role: StaffRole;
  /** SPT-387 — per-member capability grants (employees only). */
  permissions: Record<string, boolean> | null;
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

/**
 * Role-preset capability defaults (WEB-241). Employees start with the operational,
 * low-risk set ON (refer leads + manage cert templates) and the money / AI / bank /
 * accounting capabilities OFF — overridable per person. Admins (and the owner) have
 * full access implicitly, so the admin preset is every capability.
 */
export const ROLE_PRESETS: Record<"admin" | "employee", Record<StaffCapability, boolean>> = {
  admin: Object.fromEntries(STAFF_CAPABILITIES.map((c) => [c.key, true])) as Record<StaffCapability, boolean>,
  employee: {
    view_financials: false,
    view_payouts: false,
    pass_leads: true,
    train_ai: false,
    invoice_branding: false,
    bank_details: false,
    accounting: false,
    cert_templates: true,
  },
};
