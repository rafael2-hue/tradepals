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
  createdAtLabel: string;
};

const FMT = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Europe/London",
});

export async function listDocuments(ctx: AuthCtx): Promise<DocItem[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("documents")
    .select("id, name, path, size, mime, created_at")
    .eq("electrician_id", ctx.userId)
    .order("created_at", { ascending: false });

  return (
    (data ?? []) as {
      id: string;
      name: string;
      path: string;
      size: number | null;
      mime: string | null;
      created_at: string | null;
    }[]
  ).map((d) => ({
    id: d.id,
    name: d.name,
    path: d.path,
    size: d.size,
    mime: d.mime,
    createdAtLabel: d.created_at ? FMT.format(new Date(d.created_at)) : "",
  }));
}
