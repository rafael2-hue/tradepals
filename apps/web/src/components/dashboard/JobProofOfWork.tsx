"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, X, Loader2 } from "@/lib/icons";
import { createClient } from "@/lib/supabase/client";
import { addProofEntry, updateProofEntry, removeProofEntry } from "@/app/dashboard/jobs/actions";
import type { ProofEntry } from "@/lib/jobs-types";

/**
 * Job "Proof of work" (WEB-216): before/after photo pairs + a caption of what was
 * done. Mirrors the Projects proof-of-work upload pattern — photos go to the
 * org-scoped `project-media` bucket, paths persisted on jobs.proof_of_work and
 * signed server-side in getJob.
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
      <div className="flex h-20 w-20 items-center justify-center rounded-lg border border-line text-faint">
        <Loader2 className="h-4 w-4 animate-spin" />
      </div>
    );
  }
  if (url) {
    return (
      <div className="group/p relative">
        <a href={url} target="_blank" rel="noreferrer">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt={label} className="h-20 w-20 rounded-lg object-cover" />
        </a>
        <span className="pointer-events-none absolute bottom-0 left-0 right-0 rounded-b-lg bg-black/45 py-0.5 text-center text-[10px] font-medium text-white">
          {label}
        </span>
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
    <label className="flex h-20 w-20 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg border border-dashed border-line text-[11px] text-faint hover:bg-canvas hover:text-ink">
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

export default function JobProofOfWork({ jobId, entries }: { jobId: string; entries: ProofEntry[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function add() {
    start(async () => {
      await addProofEntry(jobId);
      router.refresh();
    });
  }

  function remove(id: string) {
    start(async () => {
      await removeProofEntry(jobId, id);
      router.refresh();
    });
  }

  function saveCaption(id: string, caption: string, current: string) {
    if (caption.trim() === current) return;
    start(async () => {
      await updateProofEntry(jobId, id, { caption });
      router.refresh();
    });
  }

  async function uploadPhoto(entryId: string, which: "before" | "after", file: File) {
    setError(null);
    setBusy(`${entryId}-${which}`);
    try {
      const supabase = createClient();
      const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
      const path = `jobs/${jobId}/${entryId}/${which}-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from("project-media").upload(path, file, { upsert: true });
      if (upErr) {
        setError("Photo upload failed.");
        return;
      }
      await updateProofEntry(jobId, entryId, which === "before" ? { beforePath: path } : { afterPath: path });
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  function clearPhoto(entryId: string, which: "before" | "after") {
    start(async () => {
      await updateProofEntry(jobId, entryId, which === "before" ? { beforePath: null } : { afterPath: null });
      router.refresh();
    });
  }

  return (
    <div>
      {error ? <p className="mb-2 text-[13px] text-red-600">{error}</p> : null}

      {entries.length ? (
        <ul className="space-y-3">
          {entries.map((e) => (
            <li key={e.id} className="group rounded-xl border border-line p-3">
              <div className="flex items-start gap-3">
                <div className="flex gap-2">
                  <PhotoSlot
                    label="Before"
                    url={e.beforeUrl}
                    busy={busy === `${e.id}-before`}
                    onPick={(f) => uploadPhoto(e.id, "before", f)}
                    onClear={() => clearPhoto(e.id, "before")}
                  />
                  <PhotoSlot
                    label="After"
                    url={e.afterUrl}
                    busy={busy === `${e.id}-after`}
                    onPick={(f) => uploadPhoto(e.id, "after", f)}
                    onClear={() => clearPhoto(e.id, "after")}
                  />
                </div>
                <button
                  onClick={() => remove(e.id)}
                  disabled={pending}
                  aria-label="Remove entry"
                  className="ml-auto shrink-0 rounded-full p-1 text-faint opacity-0 transition hover:bg-ink/5 hover:text-red-600 group-hover:opacity-100 active:bg-ink/10"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <textarea
                defaultValue={e.caption}
                onBlur={(ev) => saveCaption(e.id, ev.target.value, e.caption)}
                placeholder="Describe what was done…"
                rows={2}
                className="mt-2 w-full resize-y rounded-lg border border-line bg-paper px-3 py-2 text-[13px] text-ink outline-none focus:border-ink/40"
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[13px] text-faint">No proof of work yet — add before/after photos and a note of what was done.</p>
      )}

      <button
        onClick={add}
        disabled={pending}
        className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink disabled:opacity-50"
      >
        {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />} Add before / after
      </button>
    </div>
  );
}
