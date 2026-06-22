"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth";

/** Index a freshly-uploaded file in the documents table (WEB-128). */
export async function addDocument(meta: {
  name: string;
  path: string;
  size: number;
  mime: string;
}): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  const { error } = await supabase.from("documents").insert({
    electrician_id: ctx.userId,
    name: meta.name,
    path: meta.path,
    size: meta.size,
    mime: meta.mime,
  });
  if (error) return { error: error.message };
  revalidatePath("/dashboard/documents");
  return { error: null };
}

/** Remove a document — the storage object + its index row. */
export async function deleteDocument(id: string, path: string): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "Not signed in" };
  const supabase = await createClient();
  await supabase.storage.from("documents").remove([path]);
  const { error } = await supabase.from("documents").delete().eq("id", id).eq("electrician_id", ctx.userId);
  if (error) return { error: error.message };
  revalidatePath("/dashboard/documents");
  return { error: null };
}
