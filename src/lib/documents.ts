import { createClient } from "@/lib/supabase/server";
import { type AuthCtx } from "@/lib/access";

/**
 * Document Folder data layer (WEB-128). Files live in the private `documents`
 * storage bucket; this table is the index (name + path + size + optional job/
 * customer link), RLS-scoped to the electrician. Timestamps formatted server-side.
 */
export type DocItem = {
  id: string;
  name: string;
  path: string;
  size: number | null;
  mime: string | null;
  kind: string | null;
  folderId: string | null;
  tags: string[];
  createdAtLabel: string;
};

export type Folder = { id: string; name: string };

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
};

const FMT = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Europe/London",
});

function mapDoc(d: DocRow): DocItem {
  return {
    id: d.id,
    name: d.name,
    path: d.path,
    size: d.size,
    mime: d.mime,
    kind: d.kind ?? null,
    folderId: d.folder_id ?? null,
    tags: d.tags ?? [],
    createdAtLabel: d.created_at ? FMT.format(new Date(d.created_at)) : "",
  };
}

const DOC_COLS = "id, name, path, size, mime, kind, folder_id, tags, created_at";

export async function listDocuments(ctx: AuthCtx): Promise<DocItem[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("documents")
    .select(DOC_COLS)
    .eq("electrician_id", ctx.userId)
    .order("created_at", { ascending: false });
  return ((data ?? []) as DocRow[]).map(mapDoc);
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
