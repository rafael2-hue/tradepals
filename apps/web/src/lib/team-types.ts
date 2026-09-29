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
 * SPT-387 / WEB-413 — capabilities an admin can grant an individual employee.
 * Owner/admin implicitly have ALL of these; employees get the **Employee bundle**
 * (see EMPLOYEE_BUNDLE) as their effective default and can be overridden per-key.
 *
 * WEB-413 split the old coarse set so the employee model is expressible — Tools
 * access (`use_certificates`) is now independent of quote access (`create_quotes`)
 * and invoice/money access (`view_financials`). Keep in lockstep with the app's
 * STAFF_CAPABILITIES + `set_staff_permission()`'s allowed-key list (migration
 * web413_employee_access_model.sql adds the two new keys).
 */
export type StaffCapability =
  | "view_financials" // see a job's value + the money totals (money READ gate)
  | "create_quotes" // WEB-413 — build + send quotes (Quote tool + Quotes)
  | "use_certificates" // WEB-413 — the Certificates tool + tab (employee-safe; default ON)
  | "view_payouts"
  | "pass_leads"
  | "train_ai"
  | "invoice_branding"
  | "bank_details"
  | "accounting"
  | "cert_templates";

/** Fine-grained toggles group under these headings in the Members access panel (WEB-413). */
export type CapabilityGroup = "tools" | "money" | "business";

export const CAPABILITY_GROUPS: { key: CapabilityGroup; title: string }[] = [
  { key: "tools", title: "Tools & work" },
  { key: "money", title: "Money & billing" },
  { key: "business", title: "Business" },
];

export const STAFF_CAPABILITIES: {
  key: StaffCapability;
  label: string;
  description: string;
  group: CapabilityGroup;
}[] = [
  // Tools & work — employee-safe field tools.
  { key: "use_certificates", label: "Certificates", description: "Create and issue certificates", group: "tools" },
  { key: "cert_templates", label: "Certificate templates", description: "Edit the certificate templates", group: "tools" },
  // Money & billing — quote/invoice/money are independent so an employee can have
  // Tools without ever seeing money (WEB-413).
  { key: "create_quotes", label: "Quotes", description: "Build and send customer quotes", group: "money" },
  { key: "view_financials", label: "Job value & invoices", description: "See job values, money totals + manage invoices", group: "money" },
  { key: "view_payouts", label: "Payouts", description: "View account payouts", group: "money" },
  { key: "bank_details", label: "Bank details", description: "View and edit bank details", group: "money" },
  { key: "invoice_branding", label: "Invoice branding", description: "Edit invoice branding", group: "money" },
  { key: "accounting", label: "Accounting", description: "Connect Xero / QuickBooks / FreeAgent", group: "money" },
  // Business.
  { key: "pass_leads", label: "Pass leads", description: "Refer jobs and use the Referrals tab", group: "business" },
  { key: "train_ai", label: "Train Your AI", description: "Edit pricing and AI training", group: "business" },
];

/**
 * The default **Employee bundle** (WEB-413) — the effective access a fresh employee
 * has before any per-person override: the field toolkit (Inbox · Schedule · Tools ·
 * Documents + Certificates ON), but nothing that reveals or moves money (no job
 * value, quotes, invoices, payouts, or admin surfaces). `canCapability` falls back
 * to this map when a key isn't explicitly set, so certificates are ON out of the box
 * and money stays OFF. Admins override it wholesale (they implicitly have everything).
 */
export const EMPLOYEE_BUNDLE: Record<StaffCapability, boolean> = {
  use_certificates: true,
  cert_templates: false,
  create_quotes: false,
  view_financials: false,
  view_payouts: false,
  bank_details: false,
  invoice_branding: false,
  accounting: false,
  pass_leads: false,
  train_ai: false,
};

export const ROLE_META: Record<StaffRole, { label: string; tone: string }> = {
  owner: { label: "Owner", tone: "bg-brand-50 text-brand-700" },
  admin: { label: "Admin", tone: "bg-violet-50 text-violet-700" },
  employee: { label: "Employee", tone: "bg-canvas text-muted" },
};
