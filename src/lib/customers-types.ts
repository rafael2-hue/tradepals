/**
 * Client-safe customer types (WEB-42). Customers are derived from the jobs'
 * denormalized fields (there's no electrician-owned CRM table yet — see the
 * ticket), grouped by a stable key: email → phone → name.
 */
export type Customer = {
  key: string;
  name: string;
  email: string | null;
  phone: string | null;
  address: string;
  jobCount: number;
  lifetimeValue: number;
  lastActivity: string | null;
};
