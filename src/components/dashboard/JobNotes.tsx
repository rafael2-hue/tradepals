"use client";

import { useState, useTransition } from "react";
import { X, Loader2 } from "lucide-react";
import { saveJobNotes } from "@/lib/job-notes-actions";

/**
 * Notes panel for the job detail (WEB-67). Reads/writes the job's notes via a
 * server action, matching the app's model (multiple notes under one JSON field).
 * Add + delete, optimistic with a saving indicator and rollback on failure.
 */
export default function JobNotes({ jobId, notes: initial }: { jobId: string; notes: string[] }) {
  const [notes, setNotes] = useState<string[]>(initial);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function persist(next: string[]) {
    const prev = notes;
    setNotes(next);
    setError(null);
    start(async () => {
      const res = await saveJobNotes(jobId, next);
      if (!res.ok) {
        setNotes(prev);
        setError("Couldn’t save your note. Please try again.");
      }
    });
  }

  function add() {
    const t = text.trim();
    if (!t) return;
    setText("");
    persist([...notes, t]);
  }

  return (
    <section className="mt-5 rounded-[22px] border border-line bg-paper p-5 shadow-soft">
      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-semibold text-ink">Notes</h2>
        {pending ? <Loader2 className="h-4 w-4 animate-spin text-faint" /> : null}
      </div>

      {notes.length > 0 ? (
        <ul className="mt-3 space-y-2">
          {notes.map((n, i) => (
            <li
              key={`${i}-${n}`}
              className="group flex items-start justify-between gap-3 rounded-xl border border-line bg-canvas px-3.5 py-2.5"
            >
              <span className="whitespace-pre-wrap text-[14px] text-ink">{n}</span>
              <button
                onClick={() => persist(notes.filter((_, idx) => idx !== i))}
                disabled={pending}
                aria-label="Delete note"
                className="shrink-0 rounded-full p-1 text-faint opacity-0 transition-opacity hover:bg-paper hover:text-ink group-hover:opacity-100 disabled:opacity-40"
              >
                <X className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-[14px] text-faint">No notes yet.</p>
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
          className="w-full resize-y rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-[14px] text-ink outline-none placeholder:text-faint focus:border-brand-400"
        />
        <button
          onClick={add}
          disabled={pending || !text.trim()}
          className="h-[44px] self-start rounded-full border border-line bg-paper px-5 text-[14px] font-medium text-ink hover:bg-canvas disabled:opacity-50"
        >
          Add note
        </button>
      </div>

      {error ? <p className="mt-3 text-[13px] text-red-600">{error}</p> : null}
    </section>
  );
}
