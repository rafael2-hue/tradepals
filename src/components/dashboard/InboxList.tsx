"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Mail, StickyNote, Loader2 } from "lucide-react";
import { markMessageRead, markAllRead, replyToJob } from "@/app/dashboard/inbox/actions";
import { TYPE } from "@/lib/type-scale";
import type { InboxMessage, InboxNote } from "@/lib/inbox";

/** Inbox feed (WEB-97): triage customer messages + staff job-notes, reply in place. */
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

  function openReply(m: InboxMessage) {
    const isOpen = replyFor === m.id;
    setReplyFor(isOpen ? null : m.id);
    setDraft("");
    if (!isOpen && !m.read) act(() => markMessageRead(m.id));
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

  if (messages.length === 0 && notes.length === 0) {
    return (
      <div className="flex min-h-[300px] flex-col items-center justify-center rounded-2xl border border-line text-center">
        <Mail className="h-8 w-8 text-faint" strokeWidth={1.5} />
        <p className="mt-3 text-[13px] font-medium text-ink">You&apos;re all caught up</p>
        <p className="mt-1 max-w-sm text-[13px] text-faint">
          Customer emails and staff job-notes show up here to triage and reply to.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {messages.length > 0 ? (
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h2 className={`${TYPE.sectionLabel} text-faint`}>Messages</h2>
            {unreadCount > 0 ? (
              <button
                onClick={() => act(markAllRead)}
                disabled={pending}
                className="text-[12px] font-medium text-brand-600 hover:underline disabled:opacity-50"
              >
                Mark all read
              </button>
            ) : null}
          </div>
          <div className="overflow-hidden rounded-2xl border border-line">
            {messages.map((m, i) => (
              <div
                key={m.id}
                className={`px-4 py-3.5 ${i > 0 ? "border-t border-line" : ""} ${m.read ? "" : "bg-brand-50"}`}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${m.read ? "bg-transparent" : "bg-brand-500"}`}
                  />
                  <div className="min-w-0 flex-1">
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
                      <button onClick={() => openReply(m)} className="font-medium text-brand-600 hover:underline">
                        Reply
                      </button>
                      {m.jobId ? (
                        <Link href={`/dashboard/jobs/${m.jobId}`} className="text-muted hover:text-ink">
                          View job
                        </Link>
                      ) : null}
                      {!m.read ? (
                        <button
                          onClick={() => act(() => markMessageRead(m.id))}
                          disabled={pending}
                          className="text-muted hover:text-ink disabled:opacity-50"
                        >
                          Mark read
                        </button>
                      ) : null}
                    </div>
                    {replyFor === m.id ? (
                      <div className="mt-2 flex items-center gap-2">
                        <input
                          autoFocus
                          value={draft}
                          onChange={(e) => setDraft(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && send(m.jobId)}
                          placeholder="Write a reply…"
                          className="h-[40px] flex-1 rounded-lg border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-brand-400 focus:bg-paper"
                        />
                        <button
                          onClick={() => send(m.jobId)}
                          disabled={pending || !draft.trim()}
                          className="flex h-[40px] items-center gap-1.5 rounded-full bg-brand-500 px-4 text-[13px] font-medium text-white hover:bg-brand-600 disabled:opacity-50"
                        >
                          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Send
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {notes.length > 0 ? (
        <section>
          <h2 className={`mb-2 ${TYPE.sectionLabel} text-faint`}>Staff job-notes</h2>
          <div className="overflow-hidden rounded-2xl border border-line">
            {notes.map((n, i) => (
              <Link
                key={n.jobId}
                href={`/dashboard/jobs/${n.jobId}`}
                className={`block px-4 py-3.5 hover:bg-canvas ${i > 0 ? "border-t border-line" : ""}`}
              >
                <div className="flex items-start gap-3">
                  <StickyNote className="mt-0.5 h-4 w-4 shrink-0 text-faint" strokeWidth={2} />
                  <div className="min-w-0 flex-1">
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
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
