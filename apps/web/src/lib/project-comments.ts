import { createClient } from "@/lib/supabase/server";

/** Per-project comment thread (WEB-172). RLS scopes reads to projects you can access. */
export type ProjectComment = {
  id: string;
  body: string;
  authorName: string;
  isSelf: boolean;
  createdAt: string | null;
  createdAtLabel: string;
};

export type ProjectInboxThread = {
  projectId: string;
  name: string;
  preview: string;
  lastTs: number;
  lastLabel: string;
  entries: ProjectComment[];
};

const WHEN = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false });
function fmtWhen(iso: string | null): string {
  if (!iso) return "";
  const t = Date.parse(iso);
  return Number.isNaN(t) ? "" : WHEN.format(new Date(t));
}

async function staffNames(supabase: Awaited<ReturnType<typeof createClient>>): Promise<Map<string, string>> {
  const { data } = await supabase.rpc("list_account_staff");
  const m = new Map<string, string>();
  for (const s of (data ?? []) as { id: string; contact_name: string }[]) m.set(s.id, s.contact_name);
  return m;
}

function toComment(
  r: { id: string; user_id: string; body: string; created_at: string | null },
  selfId: string,
  names: Map<string, string>,
): ProjectComment {
  return {
    id: r.id,
    body: r.body,
    isSelf: r.user_id === selfId,
    authorName: r.user_id === selfId ? "You" : names.get(r.user_id) ?? "Teammate",
    createdAt: r.created_at,
    createdAtLabel: fmtWhen(r.created_at),
  };
}

/** Comments for one project (the project detail thread). */
export async function getProjectComments(projectId: string, selfId: string): Promise<ProjectComment[]> {
  const supabase = await createClient();
  const [{ data }, names] = await Promise.all([
    supabase
      .from("project_comments")
      .select("id, user_id, body, created_at")
      .eq("project_id", projectId)
      .order("created_at", { ascending: true }),
    staffNames(supabase),
  ]);
  return (data ?? []).map((r) => toComment(r as never, selfId, names));
}

/** Project comment threads for the unified Inbox — grouped by project (WEB-172). */
export async function getProjectInboxThreads(selfId: string): Promise<ProjectInboxThread[]> {
  const supabase = await createClient();
  const [{ data }, names] = await Promise.all([
    supabase
      .from("project_comments")
      .select("id, project_id, user_id, body, created_at, projects(name)")
      .order("created_at", { ascending: true }),
    staffNames(supabase),
  ]);

  const byProject = new Map<string, ProjectInboxThread>();
  for (const row of (data ?? []) as {
    id: string;
    project_id: string;
    user_id: string;
    body: string;
    created_at: string | null;
    projects: { name: string } | { name: string }[] | null;
  }[]) {
    const proj = Array.isArray(row.projects) ? row.projects[0] : row.projects;
    const entry = toComment(row, selfId, names);
    const ts = Date.parse(row.created_at ?? "") || 0;
    let t = byProject.get(row.project_id);
    if (!t) {
      t = { projectId: row.project_id, name: proj?.name || "Project", preview: "", lastTs: 0, lastLabel: "", entries: [] };
      byProject.set(row.project_id, t);
    }
    t.entries.push(entry);
    if (ts >= t.lastTs) {
      t.lastTs = ts;
      t.lastLabel = entry.createdAtLabel;
      t.preview = (row.body || "").replace(/\s+/g, " ").trim();
    }
  }
  return [...byProject.values()];
}
