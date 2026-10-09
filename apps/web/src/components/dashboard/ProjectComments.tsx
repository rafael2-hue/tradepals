"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { X, Loader2 } from "@/lib/icons";
import { addProjectComment, deleteProjectComment } from "@/app/dashboard/projects/comment-actions";
import type { ProjectComment } from "@/lib/project-comments";

/** Per-project comment thread (WEB-172) — mirrors JobNotes; author + delete-own. */
export default function ProjectComments({ projectId, comments }: { projectId: string; comments: ProjectComment[] }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function add() {
    const t = text.trim();
    if (!t) return;
    setError(null);
    setText("");
    start(async () => {
      const r = await addProjectComment(projectId, t);
      if (r.error) {
        setError(r.error);
        setText(t);
        return;
      }
      router.refresh();
    });
  }
  function remove(id: string) {
    start(async () => {
      const r = await deleteProjectComment(id, projectId);
      if (!r.error) router.refresh();
    });
  }

  return (
    <div>
      {comments.length > 0 ? (
        <ul className="space-y-2.5">
          {comments.map((c) => (
            <li key={c.id} className="group rounded-xl border border-line bg-canvas px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-medium text-ink">{c.authorName}</span>
                <span className="flex items-center gap-1.5">
                  <span className="text-[11px] text-faint">{c.createdAtLabel}</span>
                  {c.isSelf ? (
                    <button
                      onClick={() => remove(c.id)}
                      disabled={pending}
                      aria-label="Delete comment"
                      className="rounded-full p-0.5 text-faint opacity-0 transition-opacity hover:bg-ink/5 hover:text-ink group-hover:opacity-100 disabled:opacity-40 active:bg-ink/10"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </span>
              </div>
              <p className="mt-0.5 whitespace-pre-wrap text-[13px] text-muted">{c.body}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[13px] text-faint">No comments yet.</p>
      )}

      <div className="mt-3 flex flex-col gap-2.5">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") add();
          }}
          rows={2}
          placeholder="Add a comment…"
          className="w-full resize-y rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-[13px] text-ink outline-none placeholder:text-faint focus:border-ink/40"
        />
        <div className="flex items-center gap-3">
          <button
            onClick={add}
            disabled={pending || !text.trim()}
            className="h-[40px] rounded-full px-5 text-[13px] font-medium text-ink transition-colors hover:bg-ink/5 disabled:opacity-50"
          >
            Comment
          </button>
          {pending ? <Loader2 className="h-4 w-4 animate-spin text-faint" /> : null}
        </div>
      </div>
      {error ? <p className="mt-3 text-[13px] text-red-600">{error}</p> : null}
    </div>
  );
}
