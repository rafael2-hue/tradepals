"use client";

import { useState, useTransition } from "react";
import { Send, Copy, Check, Loader2, Desktop, DeviceMobile } from "@/lib/icons";
import { sendTestEmail } from "@/app/dashboard/dev/emails/actions";
// type-only: keeps the template builders out of the client bundle.
import type { PendingTemplate } from "@/lib/email/templates";

type Surface = "web" | "mobile";

export interface HarnessTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  source: string;
  sample: { label: string; value: string }[];
  variants: Record<Surface, { subject: string; html: string }>;
}

const SURFACES: { key: Surface; label: string; hint: string }[] = [
  { key: "web", label: "Web", hint: "Signs in at app.tradepals.co — no app-store copy" },
  { key: "mobile", label: "Mobile", hint: "App Store / deep-link flow" },
];

/**
 * Email QA harness UI (WEB-358). Pick a template on the left; see its web and
 * mobile variants side by side on the right, each with a "send test to me"
 * button. Emails render light inside sandboxed iframes regardless of the app
 * theme (they're print/comms artifacts).
 */
export default function EmailPreviewHarness({
  templates,
  pending = [],
}: {
  templates: HarnessTemplate[];
  pending?: PendingTemplate[];
}) {
  const [selectedId, setSelectedId] = useState(templates[0]?.id ?? "");
  const selected = templates.find((t) => t.id === selectedId) ?? templates[0];

  if (!selected) {
    return <p className="text-[13px] text-muted">No email templates are registered.</p>;
  }

  return (
    <div className="flex flex-col gap-5 lg:flex-row">
      {/* Template list */}
      <aside className="lg:w-56 lg:shrink-0">
        <p className="mb-2 px-1 text-[11px] font-medium text-faint">Templates</p>
        <nav className="flex flex-col gap-0.5">
          {templates.map((t) => {
            const active = t.id === selected.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelectedId(t.id)}
                className={`flex flex-col items-start gap-0.5 rounded-md px-2.5 py-2 text-left transition-colors ${
                  active ? "bg-canvas text-ink" : "text-muted hover:bg-canvas/60 hover:text-ink"
                }`}
              >
                <span className="text-[13px] font-medium">{t.name}</span>
                <span className="text-[11px] text-faint">{t.category}</span>
              </button>
            );
          })}
        </nav>

        {pending.length > 0 ? (
          <div className="mt-5">
            <p className="mb-2 px-1 text-[11px] font-medium text-faint">
              Not yet previewable
            </p>
            <ul className="flex flex-col gap-0.5">
              {pending.map((p) => (
                <li
                  key={p.name}
                  title={`${p.source} — ${p.owner}`}
                  className="flex flex-col items-start gap-0.5 rounded-md px-2.5 py-2 text-left opacity-70"
                >
                  <span className="text-[13px] font-medium text-muted">{p.name}</span>
                  <span className="text-[11px] text-faint">
                    {p.category} · {p.source}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-2 px-1 text-[11px] leading-4 text-faint">
              Their HTML still lives only in the edge functions. Each appears
              above once its builder is ported into the shared web module.
            </p>
          </div>
        ) : null}
      </aside>

      {/* Selected template */}
      <section className="min-w-0 flex-1">
        <div className="mb-4">
          <h2 className="text-[15px] font-semibold text-ink">{selected.name}</h2>
          <p className="mt-0.5 text-[13px] text-muted">{selected.description}</p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <code className="rounded bg-canvas px-1.5 py-0.5 text-[11px] text-muted">{selected.source}</code>
            {selected.sample.map((s) => (
              <span
                key={s.label}
                className="rounded bg-canvas px-1.5 py-0.5 text-[11px] text-muted"
              >
                <span className="text-faint">{s.label}:</span> {s.value}
              </span>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {SURFACES.map((s) => (
            <VariantCard
              key={s.key}
              templateId={selected.id}
              surface={s.key}
              label={s.label}
              hint={s.hint}
              subject={selected.variants[s.key].subject}
              html={selected.variants[s.key].html}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

function VariantCard({
  templateId,
  surface,
  label,
  hint,
  subject,
  html,
}: {
  templateId: string;
  surface: Surface;
  label: string;
  hint: string;
  subject: string;
  html: string;
}) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; msg: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const Icon = surface === "web" ? Desktop : DeviceMobile;

  function send() {
    setResult(null);
    start(async () => {
      const r = await sendTestEmail(templateId, surface);
      setResult(
        r.error
          ? { ok: false, msg: r.error }
          : { ok: true, msg: `Sent to ${r.sentTo}` },
      );
    });
  }

  async function copyHtml() {
    try {
      await navigator.clipboard.writeText(html);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked — no-op */
    }
  }

  return (
    <div className="overflow-hidden rounded-lg border border-line bg-paper shadow-soft">
      <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <Icon className="h-3.5 w-3.5 shrink-0 text-muted" />
          <span className="text-[13px] font-medium text-ink">{label}</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={copyHtml}
            title="Copy HTML"
            className="flex h-6 w-6 items-center justify-center rounded-full text-muted transition-colors hover:bg-ink/5 hover:text-ink active:bg-ink/10"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={send}
            disabled={pending}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary transition-colors hover:bg-primary-hover px-2.5 py-1 text-[12px] font-medium text-white disabled:opacity-60"
          >
            {pending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            Send test
          </button>
        </div>
      </div>

      <p className="truncate px-3 py-2 text-[12px] text-muted" title={subject}>
        <span className="text-faint">Subject:</span> {subject}
      </p>
      <p className="px-3 pb-2 text-[11px] text-faint">{hint}</p>

      <iframe
        title={`${label} preview`}
        srcDoc={html}
        sandbox=""
        className="h-[520px] w-full border-0 bg-white"
        style={{ colorScheme: "light" }}
      />

      {result ? (
        <p
          className={`px-3 py-2 text-[12px] ${result.ok ? "text-muted" : "text-[#c0392b]"}`}
        >
          {result.msg}
        </p>
      ) : null}
    </div>
  );
}
