import { createClient } from "@/lib/supabase/server";
import { type AuthCtx } from "@/lib/access";

/**
 * Document Folder data layer (WEB-128). Files live in the private `documents`
 * storage bucket; this table is the index (name + path + size + optional job/
 * customer link), RLS-scoped to the electrician. Timestamps formatted server-side.
 */
export type DocLinkType = "job" | "project" | "customer";
export type DocLink = { type: DocLinkType; id: string; name: string };

export type DocItem = {
  id: string;
  name: string;
  path: string;
  size: number | null;
  mime: string | null;
  kind: string | null;
  folderId: string | null;
  tags: string[];
  links: DocLink[];
  createdAtLabel: string;
};

export type Folder = { id: string; name: string };

/** id+name records a document can be linked to (WEB-262 pickers). */
export type LinkTargets = { jobs: DocLink[]; projects: DocLink[]; customers: DocLink[] };

type Joined = { id: string; name?: string | null; customer_name?: string | null } | null;

type DocRow = {
  id: string;
  name: string;
  path: string;
  size: number | null;
  mime: string | null;
  kind?: string | null;
  folder_id?: string | null;
  tags?: string[] | null;
  created_at: string | null;
  job?: Joined;
  project?: Joined;
  contact?: Joined;
};

const FMT = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Europe/London",
});

function mapDoc(d: DocRow): DocItem {
  const links: DocLink[] = [];
  if (d.job) links.push({ type: "job", id: d.job.id, name: (d.job.customer_name ?? "").trim() || "Untitled job" });
  if (d.project) links.push({ type: "project", id: d.project.id, name: (d.project.name ?? "").trim() || "Project" });
  if (d.contact) links.push({ type: "customer", id: d.contact.id, name: (d.contact.name ?? "").trim() || "Customer" });
  return {
    id: d.id,
    name: d.name,
    path: d.path,
    size: d.size,
    mime: d.mime,
    kind: d.kind ?? null,
    folderId: d.folder_id ?? null,
    tags: d.tags ?? [],
    links,
    createdAtLabel: d.created_at ? FMT.format(new Date(d.created_at)) : "",
  };
}

const DOC_COLS = "id, name, path, size, mime, kind, folder_id, tags, created_at";
const LIST_COLS = `${DOC_COLS}, job:jobs(id, customer_name), project:projects(id, name), contact:contacts(id, name)`;

export async function listDocuments(ctx: AuthCtx): Promise<DocItem[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("documents")
    .select(LIST_COLS)
    .eq("electrician_id", ctx.userId)
    .order("created_at", { ascending: false });
  return ((data ?? []) as unknown as DocRow[]).map(mapDoc);
}

/** id+name lists a document can be linked to — for the Documents-tab link pickers (WEB-262). */
export async function listLinkTargets(ctx: AuthCtx): Promise<LinkTargets> {
  const supabase = await createClient();
  const [jobsRes, projectsRes, contactsRes] = await Promise.all([
    supabase.from("jobs").select("id, customer_name").eq("electrician_id", ctx.userId).order("created_at", { ascending: false }),
    supabase.from("projects").select("id, name").eq("archived", false).order("updated_at", { ascending: false }),
    supabase.from("contacts").select("id, name").eq("electrician_id", ctx.userId).eq("archived", false).order("name", { ascending: true }),
  ]);
  return {
    jobs: ((jobsRes.data ?? []) as { id: string; customer_name: string | null }[]).map((r) => ({
      type: "job" as const,
      id: r.id,
      name: (r.customer_name ?? "").trim() || "Untitled job",
    })),
    projects: ((projectsRes.data ?? []) as { id: string; name: string | null }[]).map((r) => ({
      type: "project" as const,
      id: r.id,
      name: (r.name ?? "").trim() || "Project",
    })),
    customers: ((contactsRes.data ?? []) as { id: string; name: string | null }[]).map((r) => ({
      type: "customer" as const,
      id: r.id,
      name: (r.name ?? "").trim() || "Customer",
    })),
  };
}

/** The account's document folders (WEB-261), alphabetical. */
export async function listFolders(ctx: AuthCtx): Promise<Folder[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("folders")
    .select("id, name")
    .eq("electrician_id", ctx.userId)
    .order("name", { ascending: true });
  return (data ?? []) as Folder[];
}

/** Files attached to a specific job (WEB-223). */
export async function listJobAttachments(jobId: string): Promise<DocItem[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("documents")
    .select(DOC_COLS)
    .eq("job_id", jobId)
    .order("created_at", { ascending: false });
  return ((data ?? []) as DocRow[]).map(mapDoc);
}

/**
 * A customer's documents (WEB-252) — the union of files linked directly to the
 * contact (contact_id) and files linked to any of the customer's jobs (job_id).
 * Uses LIST_COLS so each row carries its job/customer link for display. RLS scopes
 * to the owner; a row matching both conditions is still returned once.
 */
export async function listCustomerAttachments(contactId: string, jobIds: string[]): Promise<DocItem[]> {
  const supabase = await createClient();
  const orClause =
    jobIds.length > 0
      ? `contact_id.eq.${contactId},job_id.in.(${jobIds.join(",")})`
      : `contact_id.eq.${contactId}`;
  const { data } = await supabase
    .from("documents")
    .select(LIST_COLS)
    .or(orClause)
    .order("created_at", { ascending: false });
  return ((data ?? []) as unknown as DocRow[]).map(mapDoc);
}

/** Files attached to a specific project (WEB-223). */
export async function listProjectAttachments(projectId: string): Promise<DocItem[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("documents")
    .select(DOC_COLS)
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });
  return ((data ?? []) as DocRow[]).map(mapDoc);
}
