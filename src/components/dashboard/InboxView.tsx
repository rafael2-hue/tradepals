"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Mail, Loader2, StickyNote, FolderKanban } from "@/lib/icons";
import { markThreadRead, markAllRead, replyToJob } from "@/app/dashboard/inbox/actions";
import PageHeader from "./PageHeader";
import type { InboxSource, InboxThread } from "@/lib/inbox";

const LIST_W_KEY = "tp.inbox.listWidth";
const LIST_W_MIN = 240;
const LIST_W_MAX = 640;

/**
 * Per-source tag (WEB-164, founder): a small icon + label so the owner can tell at
 * a glance where each item came from. Distinguished by a distinct icon + a muted
 * tint (never blue — that's money-only). `message` refines to gmail/outlook once a
 * provider is captured (WEB-171); `project` lands with WEB-172.
 */
const SOURCE_META: Record<InboxSource, { label: string; Icon: typeof Mail; tint: string }> = {
  note: { label: "Job note", Icon: StickyNote, tint: "text-amber-600" },
  message: { label: "Message", Icon: Mail, tint: "text-zinc-500" },
  gmail: { label: "Gmail", Icon: Mail, tint: "text-rose-500" },
  outlook: { label: "Outlook", Icon: Mail, tint: "text-violet-500" },
  project: { label: "Project comment", Icon: FolderKanban, tint: "text-emerald-600" },
};

function SourceTag({ source, time }: { source: InboxSource; time?: string }) {
  const m = SOURCE_META[source];
  return (
    <span className="flex items-center gap-1.5 text-[11px] text-faint">
      <m.Icon className={`h-3.5 w-3.5 shrink-0 ${m.tint}`} />
      <span>{m.label}</span>
      {time ? <span>· {time}</span> : null}
    </span>
  );
}

/**
 * Unified Inbox (WEB-164) — the owner's single pane for every conversation. A
 * master-detail two-column view: left = one thread per job (messages + staff
 * notes, most-recent first); right = that thread's full timeline + a reply box.
 * Project comments and real email read/reply plug into this same shell later.
 * Mirrors the jobs-detail two-column pattern (PageHeader + independently
 * scrolling Panels). Neutral palette, no decorative blue (#2); borderless rows (#7).
 */
const REPLY_INPUT =
  "h-[40px] flex-1 rounded-lg border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-ink/40 focus:bg-paper";
const SEND_BTN =
  "flex h-[40px] shrink-0 items-center gap-1.5 rounded-full bg-ink px-4 text-[13px] font-medium text-white hover:bg-ink-700 disabled:opacity-50";

export default function InboxView({ threads, unreadCount }: { threads: InboxThread[]; unreadCount: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [activeId, setActiveId] = useState<string | null>(threads[0]?.jobId ?? null);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [draft, setDraft] = useState("");
  const [leftWidth, setLeftWidth] = useState(340); // list pane width (WEB-180, draggable)

  // Restore the persisted split width.
  useEffect(() => {
    const saved = Number(localStorage.getItem(LIST_W_KEY));
    if (saved >= LIST_W_MIN && saved <= LIST_W_MAX) setLeftWidth(saved);
  }, []);

  // Drag the vertical divider to resize the list ↔ conversation split; persist on release.
  function startResize(e: React.MouseEvent) {
    e.preventDefault();
    const startX = e.clientX;
    const startW = leftWidth;
    const clamp = (w: number) => Math.min(LIST_W_MAX, Math.max(LIST_W_MIN, w));
    const onMove = (ev: MouseEvent) => setLeftWidth(clamp(startW + (ev.clientX - startX)));
    const onUp = (ev: MouseEvent) => {
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onUp);
      document.body.style.userSelect = "";
      localStorage.setItem(LIST_W_KEY, String(Math.round(clamp(startW + (ev.clientX - startX)))));
    };
    document.body.style.userSelect = "none";
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
  }

  const visible = useMemo(
    () => (filter === "unread" ? threads.filter((t) => t.unreadCount > 0) : threads),
    [threads, filter],
  );
  // Resolve from the full list so the open thread stays visible even once it's
  // read and filtered out of the "unread" list.
  const active = threads.find((t) => t.jobId === activeId) ?? null;

  function openThread(t: InboxThread) {
    setActiveId(t.jobId);
    setDraft("");
    if (t.unreadCount > 0) start(async () => { await markThreadRead(t.jobId); router.refresh(); });
  }

  function send() {
    if (!active || !draft.trim()) return;
    start(async () => {
      const r = await replyToJob(active.jobId, draft);
      if (!r.error) {
        setDraft("");
        router.refresh();
      }
    });
  }

  const seg = (key: "all" | "unread", label: string) => (
    <button
      onClick={() => setFilter(key)}
      className={`rounded-full px-2.5 py-1 text-[12px] font-medium transition-colors ${
        filter === key ? "bg-canvas text-ink" : "text-muted hover:text-ink"
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="shrink-0 px-4 pt-4 sm:px-6 sm:pt-6">
        <PageHeader
          breadcrumb={[{ label: "Inbox" }]}
          title="Inbox"
          titleAccessory={
            unreadCount > 0 ? (
              <span className="rounded-full bg-ink px-2 py-0.5 text-[12px] font-medium text-white">{unreadCount}</span>
            ) : null
          }
          actions={
            <div className="flex items-center gap-1">
              <div className="flex items-center rounded-full bg-paper p-0.5 shadow-button">
                {seg("all", "All")}
                {seg("unread", "Unread")}
              </div>
              {unreadCount > 0 ? (
                <button
                  onClick={() => start(async () => { await markAllRead(); router.refresh(); })}
                  disabled={pending}
                  className="ml-1 rounded-full px-2.5 py-1 text-[12px] font-medium text-muted hover:text-ink disabled:opacity-50"
                >
                  Mark all read
                </button>
              ) : null}
            </div>
          }
        />
      </div>

      {/* Single-canvas two-pane (WEB-180): list ↔ conversation inside the one white
          box, split by one full-height draggable divider — no inner cards. */}
      <div
        className="flex min-h-0 flex-1 flex-col lg:flex-row"
        style={{ "--inbox-left": `${leftWidth}px` } as React.CSSProperties}
      >
        {/* Left — thread list */}
        <div className="flex max-h-[42vh] min-h-0 w-full flex-col overflow-hidden lg:max-h-none lg:w-[var(--inbox-left)] lg:shrink-0">
          <div className="min-h-0 flex-1 overflow-y-auto py-1">
            {visible.length === 0 ? (
              <p className="px-4 py-6 text-center text-[13px] text-faint">
                {filter === "unread" ? "No unread conversations." : "No conversations yet."}
              </p>
            ) : (
              visible.map((t) => {
                const sm = SOURCE_META[t.lastSource];
                return (
                  <button
                    key={t.jobId}
                    onClick={() => openThread(t)}
                    className={`flex w-full flex-col gap-0.5 px-4 py-2.5 text-left transition-colors ${
                      t.jobId === activeId ? "bg-canvas" : "hover:bg-canvas"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-2">
                        {t.unreadCount > 0 ? <span className="h-2 w-2 shrink-0 rounded-full bg-ink" /> : null}
                        <span className={`truncate text-[13px] ${t.unreadCount > 0 ? "font-semibold text-ink" : "font-medium text-ink"}`}>
                          {t.customer}
                        </span>
                      </span>
                      <span className="shrink-0 text-[11px] text-faint">{t.lastLabel}</span>
                    </div>
                    <div className="flex min-w-0 items-center gap-1.5">
                      <sm.Icon className={`h-3.5 w-3.5 shrink-0 ${sm.tint}`} />
                      <span className="truncate text-[12px] text-muted">
                        <span className="text-faint">{sm.label}</span>
                        {t.preview ? ` · ${t.preview}` : ""}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
          {/* Connect-email entry point (SPT-442 capture / SPT-455 OAuth land here). */}
          <Link
            href="/dashboard/integrations"
            className="flex shrink-0 items-center gap-2 px-4 py-3 text-[12px] text-muted hover:text-ink"
          >
            <Mail className="h-4 w-4 shrink-0 text-faint" />
            Connect an email account
          </Link>
        </div>

        {/* Draggable divider (lg only) — a subtle full-height line; highlights on hover. */}
        <div
          onMouseDown={startResize}
          role="separator"
          aria-orientation="vertical"
          className="group/resize hidden w-3 shrink-0 cursor-col-resize items-stretch justify-center lg:flex"
        >
          <span className="w-px bg-line transition-colors group-hover/resize:bg-ink/30" />
        </div>

        {/* Right — conversation (top border on mobile in lieu of the vertical divider) */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden border-t border-line lg:border-t-0">
          {active ? (
            <>
              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-5 py-3">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium text-ink">{active.customer}</p>
                  <p className="text-[11px] text-faint">
                    {active.entries.length} message{active.entries.length === 1 ? "" : "s"}
                  </p>
                </div>
                <Link
                  href={`/dashboard/jobs/${active.jobId}`}
                  className="shrink-0 rounded-full px-2.5 py-1 text-[12px] font-medium text-muted hover:text-ink"
                >
                  View job
                </Link>
              </div>

              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-5">
                {active.entries.map((e) => {
                  const mine = e.kind === "message" && e.senderType === "electrician";
                  return (
                    <div key={e.id} className={`flex flex-col gap-1 ${mine ? "items-end" : "items-start"}`}>
                      <SourceTag source={e.source} time={e.createdAtLabel} />
                      {e.kind === "note" ? (
                        <div className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5">
                          <p className="whitespace-pre-wrap text-[13px] text-muted">{e.body}</p>
                        </div>
                      ) : (
                        <div
                          className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 text-[13px] ${
                            mine ? "bg-ink text-white" : "border border-line bg-canvas text-ink"
                          }`}
                        >
                          <p className="whitespace-pre-wrap">{e.body}</p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex shrink-0 items-center gap-2 border-t border-line p-3">
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && send()}
                  placeholder="Write a reply…"
                  className={REPLY_INPUT}
                />
                <button onClick={send} disabled={pending || !draft.trim()} className={SEND_BTN}>
                  {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Send
                </button>
              </div>
            </>
          ) : (
            <div className="flex min-h-[260px] flex-1 flex-col items-center justify-center text-center">
              <Mail className="h-8 w-8 text-faint" strokeWidth={1.5} />
              <p className="mt-3 text-[13px] font-medium text-ink">No conversation selected</p>
              <p className="mt-1 max-w-sm text-[13px] text-faint">
                Pick a thread on the left to read it and reply. Customer emails and staff job-notes land here.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
