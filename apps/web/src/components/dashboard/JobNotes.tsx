"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { X, Loader2 } from "@/lib/icons";
import Avatar from "./Avatar";
import { saveJobNotes, addJobNote, deleteJobNote } from "@/lib/job-notes-actions";
import type { AuthoredNote } from "@/lib/job-notes";

/**
 * Job notes (WEB-196) — new notes are authored (job_notes table, capture who + when,
 * shown with an avatar + name); legacy quote-JSONB notes still render (authorless).
 */
export default function JobNotes({
  jobId,
  legacyNotes,
  authoredNotes,
}: {
  jobId: string;
  legacyNotes: string[];
  authoredNotes: AuthoredNote[];
}) {
  const router = useRouter();
  const [legacy, setLegacy] = useState<string[]>(legacyNotes);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function add() {
    const t = text.trim();
    if (!t) return;
    setText("");
    setError(null);
    start(async () => {
      const r = await addJobNote(jobId, t);
      if (!r.ok) {
        setError("Couldn't save your note. Please try again.");
        setText(t);
        return;
      }
      router.refresh();
    });
  }
  function removeAuthored(id: string) {
    start(async () => {
      const r = await deleteJobNote(id, jobId);
      if (r.ok) router.refresh();
    });
  }
  function removeLegacy(i: number) {
    const next = legacy.filter((_, idx) => idx !== i);
    const prev = legacy;
    setLegacy(next);
    start(async () => {
      const r = await saveJobNotes(jobId, next);
      if (!r.ok) {
        setLegacy(prev);
        setError("Couldn't update notes.");
      }
    });
  }

  const empty = legacy.length === 0 && authoredNotes.length === 0;

  return (
    <div>
      {empty ? (
        <p className="text-[13px] text-faint">No notes yet.</p>
      ) : (
        <ul className="space-y-2.5">
          {authoredNotes.map((n) => (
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
                      onClick={() => removeAuthored(n.id)}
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
          {legacy.map((n, i) => (
            <li
              key={`legacy-${i}`}
              className="group flex items-start justify-between gap-3 rounded-xl border border-line bg-canvas px-3.5 py-2.5"
            >
              <span className="whitespace-pre-wrap text-[13px] text-ink">{n}</span>
              <button
                onClick={() => removeLegacy(i)}
                disabled={pending}
                aria-label="Delete note"
                className="shrink-0 rounded-full p-1 text-faint opacity-0 transition-opacity hover:bg-ink/5 hover:text-ink group-hover:opacity-100 disabled:opacity-40 active:bg-ink/10"
              >
                <X className="h-4 w-4" />
              </button>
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
          placeholder="Add a note about this job…"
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
