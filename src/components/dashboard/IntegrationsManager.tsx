"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { PROVIDERS, type IntegrationRow } from "@/lib/integrations-types";
import { disconnectIntegration } from "@/app/dashboard/integrations/actions";

const STATUS_META: Record<string, { label: string; tone: string }> = {
  connected: { label: "Connected", tone: "bg-green-50 text-green-700" },
  broken: { label: "Needs reconnect", tone: "bg-amber-50 text-amber-700" },
  disconnected: { label: "Not connected", tone: "bg-canvas text-muted" },
};

export default function IntegrationsManager({
  connections,
}: {
  connections: Record<string, IntegrationRow>;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [, start] = useTransition();

  function disconnect(provider: "freeagent" | "xero" | "quickbooks") {
    setErr(null);
    setBusy(provider);
    start(async () => {
      const { error } = await disconnectIntegration(provider);
      setBusy(null);
      if (error) {
        setErr("Couldn't disconnect. Try again.");
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      {PROVIDERS.map((p) => {
        const row = connections[p.id];
        const status = row?.status ?? "disconnected";
        const chip = STATUS_META[status] ?? STATUS_META.disconnected;
        const isConnected = status === "connected" || status === "broken";
        return (
          <section key={p.id} className="rounded-[22px] border border-line bg-paper p-5 shadow-soft">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2.5">
                  <h2 className="text-[15px] font-semibold text-ink">{p.name}</h2>
                  <span className={`rounded-full px-2.5 py-1 text-[12px] font-medium ${chip.tone}`}>{chip.label}</span>
                </div>
                <p className="mt-1 text-[14px] text-muted">{p.blurb}</p>
                {isConnected && row?.updatedAt ? (
                  <p className="mt-1 text-[12px] text-faint">
                    {row.accountId ? `Account ${row.accountId} · ` : ""}updated{" "}
                    {new Date(row.updatedAt).toLocaleDateString("en-GB")}
                  </p>
                ) : null}
              </div>
              <div className="shrink-0">
                {isConnected ? (
                  <button
                    onClick={() => disconnect(p.id)}
                    disabled={busy === p.id}
                    className="rounded-full border border-line px-4 py-2 text-[13px] font-medium text-muted hover:bg-canvas hover:text-ink disabled:opacity-50"
                  >
                    {busy === p.id ? "Disconnecting…" : "Disconnect"}
                  </button>
                ) : (
                  <span className="rounded-full bg-canvas px-4 py-2 text-[13px] font-medium text-faint">
                    Connect in the app
                  </span>
                )}
              </div>
            </div>
          </section>
        );
      })}
      {err ? <p className="text-[13px] text-red-600">{err}</p> : null}
      <p className="text-[12px] text-faint">
        Connecting a new integration from the web is coming next — for now, connect in the app and manage the
        connection here.
      </p>
    </div>
  );
}
