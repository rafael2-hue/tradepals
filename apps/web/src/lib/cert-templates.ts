import { createClient } from "@/lib/supabase/server";
import { type AuthCtx } from "@/lib/access";

/**
 * Cert templates — the "My Templates" library (WEB-61). Reads the app's
 * `cert_templates` blueprints (rows with `template_id IS NULL`, SPT-343). The web
 * manages the library (list / create-by-scan / rename / delete); the bounding-box
 * fill of an instance stays in the app for now.
 */
export type Blueprint = { id: string; name: string; fieldCount: number; createdAt: string | null };

export async function listBlueprints(ctx: AuthCtx): Promise<Blueprint[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("cert_templates")
    .select("id, name, fields, created_at")
    .eq("electrician_id", ctx.userId)
    .is("template_id", null)
    .order("created_at", { ascending: false });
  return ((data ?? []) as { id: string; name: string | null; fields: { fields?: unknown[] } | null; created_at: string | null }[]).map(
    (r) => ({
      id: r.id,
      name: r.name?.trim() || "Untitled template",
      fieldCount: Array.isArray(r.fields?.fields) ? (r.fields!.fields as unknown[]).length : 0,
      createdAt: r.created_at,
    }),
  );
}
