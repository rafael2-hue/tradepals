"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Download, Trash2, Loader2, FileText, ArrowSquareOut } from "@/lib/icons";
import { createClient } from "@/lib/supabase/client";
import { addDocument, deleteDocument } from "@/app/dashboard/documents/actions";
import PreviewOverlay, { type PreviewAction } from "./PreviewOverlay";
import type { DocItem } from "@/lib/documents";

/**
 * File attachments for a Job or Project's "Linked" section (WEB-223). Faint
 * "+ Add Image / PDF / Receipt" buttons upload to the private `documents` bucket
 * and index a row in `documents` scoped to job_id/project_id + a kind. Lists the
 * attached files with view/download + remove. Reuses the documents upload mechanics.
 */
const ADD = "inline-flex cursor-pointer items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink";

const TYPES: { label: string; kind: string; accept: string }[] = [
  { label: "Add Image", kind: "image", accept: "image/*" },
  { label: "Add PDF", kind: "document", accept: ".pdf,application/pdf,.doc,.docx,.xls,.xlsx" },
  { label: "Add Receipt", kind: "receipt", accept: "image/*,application/pdf" },
];

function fmtSize(n: number | null): string {
  if (!n) return "";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

type MediaKind = "image" | "pdf" | "other";
function mediaKind(d: DocItem): MediaKind {
  const mime = (d.mime ?? "").toLowerCase();
  const name = d.name.toLowerCase();
  if (mime.startsWith("image/") || d.kind === "image" || /\.(png|jpe?g|gif|webp|heic|avif|svg)$/.test(name)) return "image";
  if (mime === "application/pdf" || name.endsWith(".pdf")) return "pdf";
  return "other";
}

export default function FileAttachments({
  ownerId,
  jobId = null,
  projectId = null,
  docs,
}: {
  ownerId: string;
  jobId?: string | null;
  projectId?: string | null;
  docs: DocItem[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // WEB-441 — clicking a file opens a live preview overlay (image/PDF inline) rather
  // than punching out to a new tab. Signed URLs: one inline for the <img>/<iframe>,
  // one download-forced for the Download action.
  const [preview, setPreview] = useState<{ doc: DocItem; url: string; downloadUrl: string; media: MediaKind } | null>(null);

  async function upload(kind: string, file: File) {
    setError(null);
    setBusy(kind);
    try {
      const supabase = createClient();
      const safe = file.name.replace(/[^\w.\-]+/g, "_");
      const scope = jobId ? `jobs/${jobId}` : `projects/${projectId}`;
      const path = `${ownerId}/${scope}/${Date.now()}-${safe}`;
      const { error: upErr } = await supabase.storage.from("documents").upload(path, file, { upsert: false });
      if (upErr) {
        setError(upErr.message);
        return;
      }
      const res = await addDocument({ name: file.name, path, size: file.size, mime: file.type, jobId, projectId, kind });
      if (res.error) setError(res.error);
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  async function open(path: string) {
    const supabase = createClient();
    const { data } = await supabase.storage.from("documents").createSignedUrl(path, 60);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank", "noopener");
  }

  async function openPreview(d: DocItem) {
    const supabase = createClient();
    const [inline, dl] = await Promise.all([
      supabase.storage.from("documents").createSignedUrl(d.path, 120),
      supabase.storage.from("documents").createSignedUrl(d.path, 120, { download: true }),
    ]);
    const url = inline.data?.signedUrl;
    if (!url) {
      open(d.path); // signing failed — fall back to the plain open
      return;
    }
    setPreview({ doc: d, url, downloadUrl: dl.data?.signedUrl ?? url, media: mediaKind(d) });
  }

  function remove(d: DocItem) {
    start(async () => {
      await deleteDocument(d.id, d.path, { jobId, projectId });
      router.refresh();
    });
  }

  return (
    <div className="space-y-2">
      {error ? <p className="text-[13px] text-red-600">{error}</p> : null}

      {docs.length ? (
        <ul className="space-y-1.5">
          {docs.map((d) => (
            <li key={d.id} className="group flex items-center gap-2.5 rounded-lg border border-line px-3 py-2">
              <FileText className="h-4 w-4 shrink-0 text-faint" />
              <button onClick={() => openPreview(d)} className="min-w-0 flex-1 text-left">
                <span className="block truncate text-[13px] font-medium text-ink hover:underline">{d.name}</span>
                <span className="text-[12px] text-faint">
                  {d.kind === "receipt" ? "Receipt · " : null}
                  {fmtSize(d.size)}
                </span>
              </button>
              <button
                onClick={() => open(d.path)}
                aria-label="Download"
                className="shrink-0 rounded-full p-1 text-faint opacity-0 transition hover:bg-ink/5 hover:text-ink group-hover:opacity-100 active:bg-ink/10"
              >
                <Download className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => remove(d)}
                disabled={pending}
                aria-label="Remove"
                className="shrink-0 rounded-full p-1 text-faint opacity-0 transition hover:bg-ink/5 hover:text-red-600 group-hover:opacity-100 disabled:opacity-50 active:bg-ink/10"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {TYPES.map((t) => (
          <label key={t.kind} className={`${ADD} ${busy ? "opacity-50" : ""}`}>
            {busy === t.kind ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
            {t.label}
            <input
              type="file"
              accept={t.accept}
              className="hidden"
              disabled={!!busy}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) upload(t.kind, f);
                e.target.value = "";
              }}
            />
          </label>
        ))}
      </div>

      {/* Attachment preview overlay (WEB-441) — image inline, PDF in a viewer, else a
          "no preview" fallback; contextual Download / View actions. */}
      <PreviewOverlay
        open={!!preview}
        onClose={() => setPreview(null)}
        title={preview?.doc.name ?? "Attachment"}
        subtitle={preview ? [preview.doc.kind === "receipt" ? "Receipt" : null, fmtSize(preview.doc.size)].filter(Boolean).join(" · ") || undefined : undefined}
        actions={
          preview
            ? ([
                preview.media !== "image"
                  ? { label: "View", icon: ArrowSquareOut, href: preview.url, target: "_blank" }
                  : null,
                { label: "Download", icon: Download, href: preview.downloadUrl, download: preview.doc.name },
              ].filter(Boolean) as PreviewAction[])
            : []
        }
      >
        {preview?.media === "image" ? (
          <div className="flex items-center justify-center p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview.url} alt={preview.doc.name} className="max-h-[70vh] max-w-full object-contain" />
          </div>
        ) : preview?.media === "pdf" ? (
          <iframe src={preview.url} title={preview.doc.name} className="h-[75vh] w-full border-0 bg-white" />
        ) : preview ? (
          <div className="flex flex-col items-center gap-2 p-12 text-center">
            <FileText className="h-6 w-6 text-faint" strokeWidth={1.7} />
            <p className="text-[13px] text-muted">No inline preview for this file type.</p>
            <p className="text-[12px] text-faint">Use View or Download above to open it.</p>
          </div>
        ) : null}
      </PreviewOverlay>
    </div>
  );
}
