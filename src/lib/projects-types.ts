/** Projects — multi-party engagement container (WEB-98). Mirrors the Jobs types. */

export type ProjectStatus = "active" | "on_hold" | "completed" | "archived";

export const PROJECT_STATUS_META: Record<ProjectStatus, { label: string; tone: string }> = {
  active: { label: "Active", tone: "bg-ink/5 text-ink-700" },
  on_hold: { label: "On hold", tone: "bg-amber-50 text-amber-700" },
  completed: { label: "Completed", tone: "bg-green-50 text-green-700" },
  archived: { label: "Archived", tone: "bg-canvas text-faint" },
};

export const PROJECT_STATUSES = Object.keys(PROJECT_STATUS_META) as ProjectStatus[];

/** A member of a project — internal staff (electricianId set) or an external
 *  contractor / client contact (external fields). */
export type ProjectMember = {
  id: string;
  electricianId: string | null;
  name: string;
  company: string | null;
  trade: string | null;
  email: string | null;
  role: string; // lead | member | contractor | client_guest
  isExternal: boolean;
};

export type ProjectRow = {
  id: string;
  name: string;
  clientCompany: string | null;
  contactId: string | null;
  customerName: string | null;
  status: ProjectStatus;
  siteAddress: string | null;
  description: string | null;
  startsOn: string | null;
  dueOn: string | null;
  jobCount: number;
  memberCount: number;
  createdAt: string;
  updatedAt: string;
};

export type SnagStatus = "open" | "fixed";

export type Snag = {
  id: string;
  title: string;
  note: string;
  location: string;
  status: SnagStatus;
  createdAt: string;
  beforePath: string | null;
  afterPath: string | null;
  beforeUrl: string | null; // signed for display (server-generated)
  afterUrl: string | null;
};

export type ProjectDetail = ProjectRow & {
  members: ProjectMember[];
  snags: Snag[];
  meta: Record<string, unknown>;
};
