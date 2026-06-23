"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, X, Check, Loader2 } from "@/lib/icons";
import { addSnag, updateSnag, removeSnag } from "@/app/dashboard/projects/actions";
import type { Snag } from "@/lib/projects-types";

const FIELD =
  "h-[36px] w-full rounded-lg border border-line bg-paper px-3 text-[13px] text-ink outline-none focus:border-ink/40";

/**
 * Snaglist punch-list (WEB-98). Track defects: title · location · note, toggle
 * open ↔ fixed, remove. Stored in projects.snags jsonb. Photos + annotate/draw
 * and sharing with Jobs are the WEB-155 follow-on.
 */
export default function SnagList({ projectId, snags }: { projectId: string; snags: Snag[] }) {
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState({ title: "", location: "", note: "" });
  const [pending, start] = useTransition();

  const open = snags.filter((s) => s.status === "open").length;
  const fixed = snags.length - open;

  const run = (fn: () => Promise<{ error: string | null }>) =>
    start(async () => {
      await fn();
      router.refresh();
    });

  function add() {
    if (!f.title.trim()) return;
    start(async () => {
      await addSnag(projectId, f);
      setF({ title: "", location: "", note: "" });
      setAdding(false);
      router.refresh();
    });
  }

  return (
    <div>
      {snags.length ? (
        <p className="mb-2 text-[12px] text-faint">
          {open} open · {fixed} fixed
        </p>
      ) : null}

      <ul className="space-y-2">
        {snags.map((s) => (
          <li key={s.id} className="group flex items-start gap-2.5 rounded-xl border border-line px-3 py-2.5">
            <button
              onClick={() => run(() => updateSnag(projectId, s.id, { status: s.status === "open" ? "fixed" : "open" }))}
              disabled={pending}
              className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors ${
                s.status === "fixed" ? "border-green-500 bg-green-500 text-white" : "border-line hover:border-ink"
              }`}
              aria-label={s.status === "fixed" ? "Mark open" : "Mark fixed"}
            >
              {s.status === "fixed" ? <Check className="h-3 w-3" /> : null}
            </button>
            <div className="min-w-0 flex-1">
              <div className={`text-[13px] ${s.status === "fixed" ? "text-faint line-through" : "text-ink"}`}>{s.title}</div>
              {s.location || s.note ? (
                <div className="text-[12px] text-faint">{[s.location, s.note].filter(Boolean).join(" · ")}</div>
              ) : null}
            </div>
            <button
              onClick={() => run(() => removeSnag(projectId, s.id))}
              disabled={pending}
              className="shrink-0 rounded-md p-1 text-faint opacity-0 transition hover:bg-canvas hover:text-red-600 group-hover:opacity-100"
              aria-label="Remove snag"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </li>
        ))}
        {!snags.length && !adding ? <li className="text-[13px] text-faint">No snags yet.</li> : null}
      </ul>

      {adding ? (
        <div className="mt-2 space-y-2 rounded-xl border border-line bg-canvas p-3">
          <input className={FIELD} placeholder="What's the snag?" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} autoFocus />
          <input className={FIELD} placeholder="Location (optional)" value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} />
          <input className={FIELD} placeholder="Note (optional)" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
          <div className="flex items-center gap-2">
            <button
              onClick={add}
              disabled={pending || !f.title.trim()}
              className="flex h-[34px] items-center gap-1.5 rounded-full bg-ink px-3.5 text-[13px] font-medium text-white hover:bg-ink-700 disabled:opacity-50"
            >
              {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null} Add snag
            </button>
            <button
              onClick={() => {
                setAdding(false);
                setF({ title: "", location: "", note: "" });
              }}
              className="rounded-full px-2 py-1 text-[13px] text-muted hover:text-ink"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button onClick={() => setAdding(true)} className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink">
          <Plus className="h-3.5 w-3.5" /> Add snag
        </button>
      )}
    </div>
  );
}
