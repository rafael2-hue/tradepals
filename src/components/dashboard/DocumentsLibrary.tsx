"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Upload, FileText, Download, Trash2, Loader2, Folder } from "@/lib/icons";
import { createClient } from "@/lib/supabase/client";
import { addDocument, deleteDocument } from "@/app/dashboard/documents/actions";
import type { DocItem } from "@/lib/documents";

/** Document Folder library (WEB-128): upload to the private bucket, list, download, delete. */
function fmtSize(n: number | null): string {
  if (!n) return "—";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export default function DocumentsLibrary({
  docs,
  electricianId,
}: {
  docs: DocItem[];
  electricianId: string;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setBusy(true);
    setError(null);
    const supabase = createClient();
    for (const file of Array.from(files)) {
      const safe = file.name.replace(/[^\w.\-]+/g, "_");
      const path = `${electricianId}/${Date.now()}-${safe}`;
      const { error: upErr } = await supabase.storage.from("documents").upload(path, file, { upsert: false });
      if (upErr) {
        setError(upErr.message);
        continue;
      }
      const res = await addDocument({ name: file.name, path, size: file.size, mime: file.type });
      if (res.error) setError(res.error);
    }
    setBusy(false);
    if (inputRef.current) inputRef.current.value = "";
    router.refresh();
  }

  async function download(path: string) {
    const supabase = createClient();
    const { data, error: sErr } = await supabase.storage.from("documents").createSignedUrl(path, 60);
    if (sErr) {
      setError(sErr.message);
      return;
    }
    if (data?.signedUrl) window.open(data.signedUrl, "_blank", "noopener");
  }

  function remove(d: DocItem) {
    if (!window.confirm(`Delete "${d.name}"?`)) return;
    start(async () => {
      await deleteDocument(d.id, d.path);
      router.refresh();
    });
  }

  return (
    <div>
      <div className="mb-4 flex items-center gap-3">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          className="inline-flex h-[38px] items-center gap-2 rounded-full bg-paper px-4 text-[13px] font-medium text-ink shadow-button transition-colors hover:bg-canvas disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
          Upload
        </button>
        <input ref={inputRef} type="file" multiple className="hidden" onChange={(e) => onFiles(e.target.files)} />
        {error ? <span className="text-[13px] text-red-600">{error}</span> : null}
      </div>

      {docs.length === 0 ? (
        <div className="flex min-h-[260px] flex-col items-center justify-center rounded-2xl border border-line text-center">
          <Folder className="h-8 w-8 text-faint" />
          <p className="mt-3 text-[15px] font-medium text-ink">No documents yet</p>
          <p className="mt-1 max-w-sm text-[13px] text-faint">
            Upload certificates, quotes, compliance docs, manuals — anything you want one click away.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-line">
          {docs.map((d, i) => (
            <div
              key={d.id}
              className={`group flex items-center gap-3 px-4 py-3 ${i > 0 ? "border-t border-line" : ""}`}
            >
              <FileText className="h-5 w-5 shrink-0 text-faint" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium text-ink">{d.name}</p>
                <p className="text-[12px] text-faint">
                  {fmtSize(d.size)} · {d.createdAtLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => download(d.path)}
                title="Download"
                className="flex h-8 w-8 items-center justify-center rounded-full text-muted opacity-0 transition hover:bg-canvas hover:text-ink group-hover:opacity-100"
              >
                <Download className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => remove(d)}
                disabled={pending}
                title="Delete"
                className="flex h-8 w-8 items-center justify-center rounded-full text-muted opacity-0 transition hover:bg-canvas hover:text-red-600 group-hover:opacity-100 disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
