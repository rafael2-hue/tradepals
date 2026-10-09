"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { X, Loader2, Send, Paperclip } from "@/lib/icons";
import { sendGmail } from "@/app/dashboard/inbox/gmail-actions";
import { readFileAsAttachment, type OutgoingAttachment } from "@/lib/attachment-utils";

const FIELD =
  "h-[40px] rounded-lg border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-ink/40 focus:bg-paper";

/**
 * Compose a brand-new email from the connected Gmail account (WEB-186). Reuses
 * gmail-send (no threadId = a fresh message). Modal over a blurred dark scrim
 * (design #14); closes on X / Cancel / Escape / backdrop. Send is onyx (primary,
 * non-money — blue stays money-only, #13).
 */
export default function ComposeModal({ onClose, onSent }: { onClose: () => void; onSent: () => void }) {
  const [to, setTo] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [attachments, setAttachments] = useState<OutgoingAttachment[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  async function onFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    const read = await Promise.all(files.map(readFileAsAttachment));
    setAttachments((a) => [...a, ...read]);
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function send() {
    if (!to.trim() || !body.trim()) return;
    setError(null);
    start(async () => {
      const r = await sendGmail({ to: to.trim(), subject: subject.trim(), body, attachments });
      if (r.ok) {
        onSent();
        onClose();
      } else {
        setError("Couldn't send — check the address and your connection.");
      }
    });
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} aria-hidden />
      <div className="relative z-[81] flex max-h-[85vh] w-full max-w-[560px] flex-col rounded-2xl border border-line bg-paper shadow-lift">
        <div className="flex items-center justify-between border-b border-line px-5 py-3">
          <p className="text-[14px] font-medium text-ink">New message</p>
          <button
            onClick={onClose}
            aria-label="Close"
            className="flex h-7 w-7 items-center justify-center rounded-full text-muted hover:bg-ink/5 hover:text-ink transition-colors active:bg-ink/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-5">
          <input value={to} onChange={(e) => setTo(e.target.value)} placeholder="To" type="email" className={FIELD} />
          <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject" className={FIELD} />
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write your message…"
            rows={10}
            className={`${FIELD} min-h-[180px] flex-1 resize-none py-2.5`}
          />
          {attachments.length ? (
            <div className="flex flex-wrap gap-1.5">
              {attachments.map((a, i) => (
                <span
                  key={i}
                  className="flex items-center gap-1.5 rounded-md border border-line bg-canvas px-2 py-1 text-[12px] text-muted"
                >
                  <Paperclip className="h-3 w-3 shrink-0 text-faint" />
                  <span className="max-w-[160px] truncate">{a.filename}</span>
                  <button
                    onClick={() => setAttachments((arr) => arr.filter((_, j) => j !== i))}
                    aria-label="Remove attachment"
                    className="text-faint hover:text-ink"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          ) : null}
          {error ? <p className="text-[12px] text-red-600">{error}</p> : null}
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-line px-5 py-3">
          <button
            onClick={() => fileRef.current?.click()}
            aria-label="Attach files"
            title="Attach files"
            className="flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-ink/5 hover:text-ink transition-colors active:bg-ink/10"
          >
            <Paperclip className="h-4 w-4" />
          </button>
          <input ref={fileRef} type="file" multiple onChange={onFiles} className="hidden" />
          <div className="flex items-center gap-2">
            <button onClick={onClose} className="rounded-full px-3 py-1.5 text-[13px] font-medium text-muted hover:text-ink">
              Cancel
            </button>
            <button
              onClick={send}
              disabled={pending || !to.trim() || !body.trim()}
              className="flex items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 text-[13px] font-medium text-white hover:bg-primary-hover disabled:opacity-50"
            >
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Send
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
