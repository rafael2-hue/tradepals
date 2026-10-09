"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { X, Loader2 } from "@/lib/icons";
import Avatar from "./Avatar";
import { addContactNote, deleteContactNote } from "@/app/dashboard/customers/actions";
import type { AuthoredNote } from "@/lib/job-notes";

/** Customer notes (WEB-243) — authored notes (who + when), mirroring JobNotes. */
export default function ContactNotes({ contactId, notes }: { contactId: string; notes: AuthoredNote[] }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function add() {
    const t = text.trim();
    if (!t) return;
    setText("");
    setError(null);
    start(async () => {
      const r = await addContactNote(contactId, t);
      if (!r.ok) {
        setError("Couldn't save your note. Please try again.");
        setText(t);
        return;
      }
      router.refresh();
    });
  }
  function remove(id: string) {
    start(async () => {
      const r = await deleteContactNote(id, contactId);
      if (r.ok) router.refresh();
    });
  }

  return (
    <div>
      {notes.length === 0 ? (
        <p className="text-[13px] text-faint">No notes yet.</p>
      ) : (
        <ul className="space-y-2.5">
          {notes.map((n) => (
            <li key={n.id} className="group rounded-xl border border-line bg-canvas px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5">
                  <Avatar name={n.authorName} size="xs" />
                  <span className="text-[12px] font-medium text-ink">{n.authorName}</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="text-[11px] text-faint">{n.createdAtLabel}</span>
                  {n.isSelf ? (
                    <button
                      onClick={() => remove(n.id)}
                      disabled={pending}
                      aria-label="Delete note"
                      className="rounded-full p-0.5 text-faint opacity-0 transition-opacity hover:bg-ink/5 hover:text-ink group-hover:opacity-100 disabled:opacity-40 active:bg-ink/10"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </span>
              </div>
              <p className="mt-0.5 whitespace-pre-wrap text-[13px] text-muted">{n.body}</p>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 flex flex-col gap-2.5">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") add();
          }}
          rows={2}
          placeholder="Add a note about this customer…"
          className="w-full resize-y rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-[13px] text-ink outline-none placeholder:text-faint focus:border-ink/40"
        />
        <div className="flex items-center gap-3">
          <button
            onClick={add}
            disabled={pending || !text.trim()}
            className="h-[44px] rounded-full px-5 text-[13px] font-medium text-ink transition-colors hover:bg-ink/5 disabled:opacity-50"
          >
            Add note
          </button>
          {pending ? <Loader2 className="h-4 w-4 animate-spin text-faint" /> : null}
        </div>
      </div>
      {error ? <p className="mt-3 text-[13px] text-red-600">{error}</p> : null}
    </div>
  );
}
