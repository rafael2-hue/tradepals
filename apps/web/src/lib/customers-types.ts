/**
 * Client-safe customer types (WEB-42 / WEB-50). Customers come from two sources,
 * unified into one list: the electrician-owned `contacts` table (first-class,
 * created/edited on web — `contactId` set, `key` = "c:<id>") and customers
 * derived from jobs' denormalized fields (no contact yet — grouped by
 * email → phone → name). A contact that matches a job-derived customer absorbs
 * its jobs + becomes editable.
 */
export type Customer = {
  key: string;
  contactId: string | null;
  name: string;
  email: string | null;
  phone: string | null;
  address: string;
  notes: string | null;
  jobCount: number;
  lifetimeValue: number;
  lastActivity: string | null;
  favourite?: boolean; // WEB-251
  tags?: string[]; // WEB-245 — segments
  // Detail-only (first-class contacts) — owner + timestamps for the Properties panel (WEB-242).
  assignedTo?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  // Expanded data model (WEB-249) — detail-only.
  kind?: string; // individual | business
  companyName?: string | null;
  phoneAlt?: string | null;
  emailBilling?: string | null;
  preferredContact?: string | null; // call | sms | whatsapp | email
  vatNumber?: string | null;
  paymentTerms?: string | null;
};
