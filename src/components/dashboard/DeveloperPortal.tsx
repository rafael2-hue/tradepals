"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Copy, Check, KeyRound, Trash2 } from "lucide-react";
import { createApiKey, revokeApiKey, deleteApiKey } from "@/app/dashboard/developers/actions";

export type ApiKeyRow = {
  id: string;
  name: string;
  key_prefix: string;
  scopes: string[];
  last_used_at: string | null;
  created_at: string;
  revoked_at: string | null;
};

const SCOPES: { id: string; label: string }[] = [
  { id: "jobs:read", label: "Jobs" },
  { id: "quotes:read", label: "Quotes" },
  { id: "invoices:read", label: "Invoices" },
  { id: "certs:read", label: "Certificates" },
  { id: "customers:read", label: "Customers" },
  { id: "webhooks:read", label: "Webhooks · read" },
  { id: "webhooks:write", label: "Webhooks · manage" },
];
const READ_DEFAULT = ["jobs:read", "quotes:read", "invoices:read", "certs:read", "customers:read"];

function CopyButton({ value }: { value: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        } catch {
          /* clipboard blocked — no-op */
        }
      }}
      className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-3 py-1.5 text-[12px] font-medium text-muted hover:bg-canvas hover:text-ink"
    >
      {done ? <Check size={13} /> : <Copy size={13} />}
      {done ? "Copied" : "Copy"}
    </button>
  );
}

function Code({ children }: { children: string }) {
  return (
    <div className="relative">
      <pre className="overflow-x-auto rounded-xl bg-ink/[0.04] p-4 pr-20 font-mono text-[12.5px] leading-relaxed text-ink">
        {children}
      </pre>
      <div className="absolute right-3 top-3">
        <CopyButton value={children} />
      </div>
    </div>
  );
}

export default function DeveloperPortal({
  initialKeys,
  apiBase,
  mcpUrl,
}: {
  initialKeys: ApiKeyRow[];
  apiBase: string;
  mcpUrl: string;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [scopes, setScopes] = useState<string[]>(READ_DEFAULT);
  const [newKey, setNewKey] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function toggle(s: string) {
    setScopes((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));
  }

  function create() {
    setErr(null);
    setNewKey(null);
    if (scopes.length === 0) {
      setErr("Pick at least one scope.");
      return;
    }
    start(async () => {
      const res = await createApiKey(name.trim() || "API key", scopes);
      if (!res.ok) {
        setErr(res.error);
        return;
      }
      setNewKey(res.key);
      setName("");
      setScopes(READ_DEFAULT);
      router.refresh();
    });
  }

  function revoke(id: string) {
    setErr(null);
    setBusy(id);
    start(async () => {
      const { error } = await revokeApiKey(id);
      setBusy(null);
      if (error) setErr(error);
      else router.refresh();
    });
  }

  function remove(id: string) {
    setErr(null);
    setBusy(id);
    start(async () => {
      const { error } = await deleteApiKey(id);
      setBusy(null);
      if (error) setErr(error);
      else router.refresh();
    });
  }

  const active = initialKeys.filter((k) => !k.revoked_at);
  const revoked = initialKeys.filter((k) => k.revoked_at);

  return (
    <div className="space-y-8">
      {/* Reveal-once box */}
      {newKey ? (
        <section className="rounded-[22px] border border-brand-500/30 bg-brand-500/[0.04] p-5">
          <div className="flex items-center gap-2">
            <KeyRound size={16} className="text-brand-600" />
            <h2 className="text-[15px] font-semibold text-ink">Your new API key</h2>
          </div>
          <p className="mt-1 text-[13px] text-muted">
            Copy it now — for your security it won&apos;t be shown again.
          </p>
          <div className="mt-3 flex items-center gap-3">
            <code className="min-w-0 flex-1 truncate rounded-xl bg-paper px-3 py-2.5 font-mono text-[13px] text-ink">
              {newKey}
            </code>
            <CopyButton value={newKey} />
          </div>
        </section>
      ) : null}

      {/* Create */}
      <section className="rounded-[22px] border border-line bg-paper p-5 shadow-soft">
        <h2 className="text-[15px] font-semibold text-ink">Create an API key</h2>
        <p className="mt-1 text-[14px] text-muted">
          Keys are scoped and can be revoked any time. Choose only what the integration needs.
        </p>

        <div className="mt-4 max-w-sm">
          <label className="block text-[13px] font-medium text-ink">Name</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Zapier, Bookkeeping sync"
            className="mt-1.5 w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-[14px] text-ink outline-none placeholder:text-faint focus:border-ink/25"
          />
        </div>

        <div className="mt-4">
          <span className="block text-[13px] font-medium text-ink">Scopes</span>
          <div className="mt-2 flex flex-wrap gap-2">
            {SCOPES.map((s) => {
              const on = scopes.includes(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => toggle(s.id)}
                  className={`rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors ${
                    on
                      ? "border-brand-500 bg-brand-500/10 text-brand-600"
                      : "border-line bg-paper text-muted hover:bg-canvas hover:text-ink"
                  }`}
                >
                  {s.label}
                </button>
              );
            })}
          </div>
        </div>

        <button
          onClick={create}
          disabled={pending}
          className="mt-5 inline-flex h-11 items-center rounded-full bg-brand-500 px-5 text-[15px] font-medium text-white hover:bg-brand-600 disabled:opacity-50"
        >
          {pending ? "Creating…" : "Create key"}
        </button>
        {err ? <p className="mt-3 text-[13px] text-red-600">{err}</p> : null}
      </section>

      {/* Keys list */}
      <section>
        <h2 className="mb-3 text-[15px] font-semibold text-ink">Your keys</h2>
        {active.length === 0 && revoked.length === 0 ? (
          <p className="rounded-[22px] border border-dashed border-line bg-paper px-5 py-8 text-center text-[14px] text-faint">
            No keys yet. Create one above to start building.
          </p>
        ) : (
          <div className="space-y-3">
            {[...active, ...revoked].map((k) => (
              <div
                key={k.id}
                className="flex items-center justify-between gap-4 rounded-[22px] border border-line bg-paper p-5 shadow-soft"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5">
                    <h3 className="truncate text-[15px] font-semibold text-ink">{k.name}</h3>
                    {k.revoked_at ? (
                      <span className="rounded-full bg-canvas px-2.5 py-0.5 text-[12px] font-medium text-faint">
                        Revoked
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 font-mono text-[13px] text-muted">{k.key_prefix}••••••••</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {k.scopes.map((s) => (
                      <span key={s} className="rounded-full bg-canvas px-2 py-0.5 text-[11px] font-medium text-muted">
                        {s}
                      </span>
                    ))}
                  </div>
                  <p className="mt-2 text-[12px] text-faint">
                    Created {new Date(k.created_at).toLocaleDateString("en-GB")}
                    {k.last_used_at
                      ? ` · last used ${new Date(k.last_used_at).toLocaleDateString("en-GB")}`
                      : " · never used"}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {!k.revoked_at ? (
                    <button
                      onClick={() => revoke(k.id)}
                      disabled={busy === k.id}
                      className="rounded-full border border-line px-4 py-2 text-[13px] font-medium text-muted hover:bg-canvas hover:text-ink disabled:opacity-50"
                    >
                      {busy === k.id ? "…" : "Revoke"}
                    </button>
                  ) : (
                    <button
                      onClick={() => remove(k.id)}
                      disabled={busy === k.id}
                      title="Delete permanently"
                      className="rounded-full border border-line p-2 text-faint hover:bg-canvas hover:text-red-600 disabled:opacity-50"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Docs */}
      <section className="space-y-5">
        <h2 className="text-[15px] font-semibold text-ink">Documentation</h2>

        <div className="rounded-[22px] border border-line bg-paper p-5 shadow-soft">
          <h3 className="text-[14px] font-semibold text-ink">Quickstart</h3>
          <p className="mt-1 mb-3 text-[14px] text-muted">
            Authenticate with your key as a bearer token. All reads are scoped to your account.
          </p>
          <Code>{`curl ${apiBase}/invoices \\
  -H "Authorization: Bearer YOUR_KEY"`}</Code>
        </div>

        <div className="rounded-[22px] border border-line bg-paper p-5 shadow-soft">
          <h3 className="text-[14px] font-semibold text-ink">Resources</h3>
          <div className="mt-3 overflow-hidden rounded-xl border border-line">
            <table className="w-full text-left text-[13px]">
              <tbody className="divide-y divide-line">
                {[
                  ["GET /jobs · /jobs/:id", "jobs:read"],
                  ["GET /quotes · /quotes/:id", "quotes:read"],
                  ["GET /invoices · /invoices/:id", "invoices:read"],
                  ["GET /certificates · /certificates/:id", "certs:read"],
                  ["GET /customers", "customers:read"],
                  ["GET/POST/DELETE /webhooks", "webhooks:read / webhooks:write"],
                ].map(([path, scope]) => (
                  <tr key={path}>
                    <td className="px-3 py-2 font-mono text-ink">{path}</td>
                    <td className="px-3 py-2 text-muted">{scope}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-[13px] text-faint">
            Lists take <code className="font-mono">?limit</code> (max 100) and{" "}
            <code className="font-mono">?offset</code>. Rate limit: 120 requests / minute per key.
          </p>
        </div>

        <div className="rounded-[22px] border border-line bg-paper p-5 shadow-soft">
          <h3 className="text-[14px] font-semibold text-ink">Webhooks</h3>
          <p className="mt-1 mb-3 text-[14px] text-muted">
            Register an HTTPS endpoint (needs a <code className="font-mono">webhooks:write</code> key) and
            we POST a signed JSON body on each subscribed event. The secret is returned once.
          </p>
          <Code>{`curl -X POST ${apiBase}/webhooks \\
  -H "Authorization: Bearer YOUR_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"url":"https://example.com/hook","event_types":["payment_succeeded","invoice_sent"]}'`}</Code>
          <p className="mt-3 text-[13px] text-muted">
            Each delivery carries <code className="font-mono">X-TradePals-Signature: t=&lt;unix&gt;,v1=&lt;hex&gt;</code>,
            where <code className="font-mono">v1</code> is{" "}
            <code className="font-mono">HMAC-SHA256(secret, &quot;&lt;t&gt;.&lt;raw body&gt;&quot;)</code>. Recompute
            and compare to verify. Events mirror the job lifecycle (lead_created, quote_sent, invoice_sent,
            payment_succeeded, certificate_linked, referral_sent, job_completed, …) or use{" "}
            <code className="font-mono">*</code>. Failed deliveries retry with backoff.
          </p>
        </div>

        <div className="rounded-[22px] border border-line bg-paper p-5 shadow-soft">
          <h3 className="text-[14px] font-semibold text-ink">MCP server (AI assistants)</h3>
          <p className="mt-1 mb-3 text-[14px] text-muted">
            Connect Claude, ChatGPT or Gemini to your account. Add this remote MCP server with your key:
          </p>
          <Code>{`{
  "mcpServers": {
    "tradepals": {
      "url": "${mcpUrl}",
      "headers": { "Authorization": "Bearer YOUR_KEY" }
    }
  }
}`}</Code>
          <p className="mt-3 text-[13px] text-faint">
            Tools: list_jobs, get_job, list_quotes, list_invoices, list_certificates, list_customers —
            each gated by the matching read scope on your key.
          </p>
        </div>
      </section>
    </div>
  );
}
