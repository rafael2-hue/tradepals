"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Mail, Loader2 } from "@/lib/icons";
import { markMessageRead, markAllRead, replyToJob } from "@/app/dashboard/inbox/actions";
import { TYPE } from "@/lib/type-scale";
import type { InboxMessage, InboxNote } from "@/lib/inbox";

/**
 * Inbox feed (WEB-97 / WEB-147): customer messages + staff job-notes as a
 * borderless timeline (dotted rail + marker per entry, #7), reply in place to
 * either without opening the job, and a connect-email entry point. Neutral palette
 * — no decorative blue (#2).
 */
function Marker({ unread, last }: { unread?: boolean; last?: boolean }) {
  return (
    <div className="flex flex-col items-center self-stretch">
      <span
        className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${unread ? "bg-ink" : "border border-line bg-paper"}`}
      />
      {!last ? <span className="my-1 w-px flex-1 border-l border-dashed border-line" /> : null}
    </div>
  );
}

const SEND_BTN =
  "flex h-[40px] items-center gap-1.5 rounded-full bg-ink px-4 text-[13px] font-medium text-white hover:bg-ink-700 disabled:opacity-50";
const REPLY_INPUT =
  "h-[40px] flex-1 rounded-lg border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-ink/40 focus:bg-paper";
const ACTION = "font-medium text-muted hover:text-ink";

export default function InboxList({
  messages,
  notes,
}: {
  messages: InboxMessage[];
  notes: InboxNote[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [replyFor, setReplyFor] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const unreadCount = messages.filter((m) => !m.read).length;

  function act(fn: () => Promise<{ error: string | null }>) {
    start(async () => {
      await fn();
      router.refresh();
    });
  }

  function toggleReply(key: string, markReadId?: string) {
    const isOpen = replyFor === key;
    setReplyFor(isOpen ? null : key);
    setDraft("");
    if (!isOpen && markReadId) act(() => markMessageRead(markReadId));
  }

  function send(jobId: string | null) {
    if (!jobId || !draft.trim()) return;
    start(async () => {
      const r = await replyToJob(jobId, draft);
      if (!r.error) {
        setDraft("");
        setReplyFor(null);
        router.refresh();
      }
    });
  }

  function ReplyBox({ jobId }: { jobId: string | null }) {
    return (
      <div className="mt-2 flex items-center gap-2">
        <input
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send(jobId)}
          placeholder="Write a reply…"
          className={REPLY_INPUT}
        />
        <button onClick={() => send(jobId)} disabled={pending || !draft.trim()} className={SEND_BTN}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Send
        </button>
      </div>
    );
  }

  const empty = messages.length === 0 && notes.length === 0;

  return (
    <div className="space-y-7">
      {/* Connect an email account so inbound enquiries land here (SPT-442). */}
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-canvas px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <Mail className="h-4 w-4 shrink-0 text-faint" />
          <p className="truncate text-[13px] text-muted">
            Connect an email account so customer enquiries arrive here.
          </p>
        </div>
        <Link
          href="/dashboard/integrations"
          className="shrink-0 rounded-full bg-paper px-3 py-1.5 text-[13px] font-medium text-ink shadow-button hover:bg-paper/80"
        >
          Connect email
        </Link>
      </div>

      {empty ? (
        <div className="flex min-h-[260px] flex-col items-center justify-center text-center">
          <Mail className="h-8 w-8 text-faint" strokeWidth={1.5} />
          <p className="mt-3 text-[13px] font-medium text-ink">You&apos;re all caught up</p>
          <p className="mt-1 max-w-sm text-[13px] text-faint">
            Customer emails and staff job-notes show up here to triage and reply to.
          </p>
        </div>
      ) : null}

      {messages.length > 0 ? (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className={`${TYPE.sectionLabel} text-faint`}>Messages</h2>
            {unreadCount > 0 ? (
              <button onClick={() => act(markAllRead)} disabled={pending} className={`text-[12px] ${ACTION} disabled:opacity-50`}>
                Mark all read
              </button>
            ) : null}
          </div>
          <div>
            {messages.map((m, i) => (
              <div key={m.id} className="flex gap-3">
                <Marker unread={!m.read} last={i === messages.length - 1} />
                <div className="min-w-0 flex-1 pb-5">
                  <div className="flex items-center justify-between gap-3">
                    <p className="truncate text-[13px] font-medium text-ink">
                      {m.senderType === "electrician" ? "You" : m.customer}
                      <span className="ml-2 text-[12px] font-normal text-faint">
                        {m.senderType === "electrician" ? "replied" : "messaged"}
                      </span>
                    </p>
                    <span className="shrink-0 text-[12px] text-faint">{m.createdAtLabel}</span>
                  </div>
                  <p className="mt-0.5 whitespace-pre-wrap text-[13px] text-muted">{m.body}</p>
                  <div className="mt-2 flex items-center gap-3 text-[12px]">
                    <button onClick={() => toggleReply(m.id, m.read ? undefined : m.id)} className={ACTION}>
                      Reply
                    </button>
                    {m.jobId ? (
                      <Link href={`/dashboard/jobs/${m.jobId}`} className="text-muted hover:text-ink">
                        View job
                      </Link>
                    ) : null}
                    {!m.read ? (
                      <button onClick={() => act(() => markMessageRead(m.id))} disabled={pending} className={`${ACTION} disabled:opacity-50`}>
                        Mark read
                      </button>
                    ) : null}
                  </div>
                  {replyFor === m.id ? <ReplyBox jobId={m.jobId} /> : null}
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {notes.length > 0 ? (
        <section>
          <h2 className={`mb-3 ${TYPE.sectionLabel} text-faint`}>Staff job-notes</h2>
          <div>
            {notes.map((n, i) => {
              const key = `n:${n.jobId}`;
              return (
                <div key={n.jobId} className="flex gap-3">
                  <Marker last={i === notes.length - 1} />
                  <div className="min-w-0 flex-1 pb-5">
                    <div className="flex items-center justify-between gap-3">
                      <p className="truncate text-[13px] font-medium text-ink">
                        {n.customer}
                        <span className="ml-2 text-[12px] font-normal text-faint">
                          {n.notes.length} note{n.notes.length > 1 ? "s" : ""}
                        </span>
                      </p>
                      <span className="shrink-0 text-[12px] text-faint">{n.createdAtLabel}</span>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[13px] text-muted">{n.notes[n.notes.length - 1]}</p>
                    <div className="mt-2 flex items-center gap-3 text-[12px]">
                      <button onClick={() => toggleReply(key)} className={ACTION}>
                        Reply
                      </button>
                      <Link href={`/dashboard/jobs/${n.jobId}`} className="text-muted hover:text-ink">
                        View job
                      </Link>
                    </div>
                    {replyFor === key ? <ReplyBox jobId={n.jobId} /> : null}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}
    </div>
  );
}
