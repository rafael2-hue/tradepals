"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, X, Check, Loader2 } from "@/lib/icons";
import { createClient } from "@/lib/supabase/client";
import { addSnag, updateSnag, removeSnag } from "@/app/dashboard/projects/actions";
import type { Snag } from "@/lib/projects-types";

const FIELD =
  "h-[36px] w-full rounded-lg border border-line bg-paper px-3 text-[13px] text-ink outline-none focus:border-ink/40";

/**
 * Proof of Work editor (WEB-98 / WEB-155; renamed from "Snaglist" in WEB-220).
 * Track items (title · location · note), toggle open ↔ done, with before/after
 * photos uploaded to the org-scoped `project-media` bucket. Stored in
 * projects.snags jsonb; photo paths signed server-side for display.
 */
function PhotoSlot({
  label,
  url,
  busy,
  onPick,
  onClear,
}: {
  label: string;
  url: string | null;
  busy: boolean;
  onPick: (f: File) => void;
  onClear: () => void;
}) {
  if (busy) {
    return (
      <div className="flex h-16 w-16 items-center justify-center rounded-lg border border-line text-faint">
        <Loader2 className="h-4 w-4 animate-spin" />
      </div>
    );
  }
  if (url) {
    return (
      <div className="group/p relative">
        <a href={url} target="_blank" rel="noreferrer">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt={label} className="h-16 w-16 rounded-lg object-cover" />
        </a>
        <button
          onClick={onClear}
          className="absolute -right-1.5 -top-1.5 hidden h-4 w-4 items-center justify-center rounded-full bg-ink text-paper group-hover/p:flex"
          aria-label={`Remove ${label} photo`}
        >
          <X className="h-2.5 w-2.5" />
        </button>
      </div>
    );
  }
  return (
    <label className="flex h-16 w-16 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg border border-dashed border-line text-[10px] text-faint hover:bg-canvas hover:text-ink">
      <Plus className="h-4 w-4" />
      {label}
      <input
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onPick(f);
        }}
      />
    </label>
  );
}

export default function SnagList({ projectId, snags }: { projectId: string; snags: Snag[] }) {
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState({ title: "", location: "", note: "" });
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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

  async function uploadPhoto(snagId: string, which: "before" | "after", file: File) {
    setError(null);
    setBusy(`${snagId}-${which}`);
    try {
      const supabase = createClient();
      const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
      const path = `${projectId}/${snagId}/${which}-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from("project-media").upload(path, file, { upsert: true });
      if (upErr) {
        setError("Photo upload failed.");
        return;
      }
      await updateSnag(projectId, snagId, which === "before" ? { beforePath: path } : { afterPath: path });
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  function clearPhoto(snagId: string, which: "before" | "after") {
    run(() => updateSnag(projectId, snagId, which === "before" ? { beforePath: null } : { afterPath: null }));
  }

  return (
    <div>
      {snags.length ? (
        <p className="mb-2 text-[12px] text-faint">
          {open} open · {fixed} fixed
        </p>
      ) : null}
      {error ? <p className="mb-2 text-[13px] text-red-600">{error}</p> : null}

      <ul className="space-y-2">
        {snags.map((s) => (
          <li key={s.id} className="group rounded-xl border border-line px-3 py-2.5">
            <div className="flex items-start gap-2.5">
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
                className="shrink-0 rounded-full p-1 text-faint opacity-0 transition hover:bg-ink/5 hover:text-red-600 group-hover:opacity-100 active:bg-ink/10"
                aria-label="Remove item"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="mt-2 flex gap-2 pl-[26px]">
              <PhotoSlot label="Before" url={s.beforeUrl} busy={busy === `${s.id}-before`} onPick={(file) => uploadPhoto(s.id, "before", file)} onClear={() => clearPhoto(s.id, "before")} />
              <PhotoSlot label="After" url={s.afterUrl} busy={busy === `${s.id}-after`} onPick={(file) => uploadPhoto(s.id, "after", file)} onClear={() => clearPhoto(s.id, "after")} />
            </div>
          </li>
        ))}
        {!snags.length && !adding ? <li className="text-[13px] text-faint">Nothing added yet.</li> : null}
      </ul>

      {adding ? (
        <div className="mt-2 space-y-2 rounded-xl border border-line bg-canvas p-3">
          <input className={FIELD} placeholder="What was done?" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} autoFocus />
          <input className={FIELD} placeholder="Location (optional)" value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} />
          <input className={FIELD} placeholder="Note (optional)" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
          <div className="flex items-center gap-2">
            <button
              onClick={add}
              disabled={pending || !f.title.trim()}
              className="flex h-[34px] items-center gap-1.5 rounded-full bg-primary px-3.5 text-[13px] font-medium text-white hover:bg-primary-hover disabled:opacity-50"
            >
              {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null} Add item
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
          <Plus className="h-3.5 w-3.5" /> Add item
        </button>
      )}
    </div>
  );
}
