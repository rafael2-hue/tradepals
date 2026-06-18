import { getAuthContext, requireTabAccess } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import DeveloperPortal, { type ApiKeyRow } from "@/components/dashboard/DeveloperPortal";

export const dynamic = "force-dynamic";

export default async function DevelopersPage() {
  await requireTabAccess("/dashboard/developers");
  const { ctx } = await getAuthContext();
  if (!ctx) return null;

  // List the account's keys directly under the user's session (RLS: own rows;
  // key_hash is column-revoked so it never comes back). Minting/revoking go
  // through the api-keys edge function via the server actions.
  const supabase = await createClient();
  const { data } = await supabase
    .from("api_keys")
    .select("id, name, key_prefix, scopes, last_used_at, created_at, revoked_at")
    .eq("electrician_id", ctx.userId)
    .order("created_at", { ascending: false });

  const supaUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const apiBase = `${supaUrl}/functions/v1/api/v1`;
  const mcpUrl = `${supaUrl}/functions/v1/mcp`;

  return (
    <div className="px-6 py-8 sm:px-10 sm:py-10">
      <header className="mb-6">
        <h1 className="text-[26px] font-medium tracking-[-0.02em] text-ink">Developers</h1>
        <p className="mt-1.5 text-[15px] text-muted">
          Build on TradePals — a REST API, webhooks, and an MCP server for AI assistants.
          Create a key, then read your jobs, quotes, invoices, certificates and customers.
        </p>
      </header>

      <DeveloperPortal
        initialKeys={(data ?? []) as ApiKeyRow[]}
        apiBase={apiBase}
        mcpUrl={mcpUrl}
      />
    </div>
  );
}
