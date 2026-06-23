"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Upload, FileText, Download, Trash2, Loader2, Folder, X } from "@/lib/icons";
import { createClient } from "@/lib/supabase/client";
import { addDocument, deleteDocument } from "@/app/dashboard/documents/actions";
import type { DocItem } from "@/lib/documents";

/** Document Folder library (WEB-128 / WEB-148): upload, list, in-app preview, download, delete. */
function fmtSize(n: number | null): string {
  if (!n) return "—";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

type Kind = "image" | "pdf" | "office" | "text" | "other";
function kindOf(d: DocItem): Kind {
  const ext = d.name.split(".").pop()?.toLowerCase() || "";
  const mime = d.mime || "";
  if (mime.startsWith("image/") || ["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp"].includes(ext)) return "image";
  if (mime === "application/pdf" || ext === "pdf") return "pdf";
  if (["doc", "docx", "xls", "xlsx", "ppt", "pptx"].includes(ext)) return "office";
  if (["txt", "csv", "md", "json", "log"].includes(ext)) return "text";
  return "other";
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

  // In-app viewer (WEB-148)
  const [viewing, setViewing] = useState<DocItem | null>(null);
  const [viewUrl, setViewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!viewing) return;
    let alive = true;
    setViewUrl(null);
    (async () => {
      const supabase = createClient();
      const { data } = await supabase.storage.from("documents").createSignedUrl(viewing.path, 600);
      if (alive) setViewUrl(data?.signedUrl ?? null);
    })();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setViewing(null);
    window.addEventListener("keydown", onKey);
    return () => {
      alive = false;
      window.removeEventListener("keydown", onKey);
    };
  }, [viewing]);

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
      if (viewing?.id === d.id) setViewing(null);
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
              onClick={() => setViewing(d)}
              className={`group flex cursor-pointer items-center gap-3 px-4 py-3 hover:bg-canvas ${i > 0 ? "border-t border-line" : ""}`}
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
                onClick={(e) => {
                  e.stopPropagation();
                  download(d.path);
                }}
                title="Download"
                className="flex h-8 w-8 items-center justify-center rounded-full text-muted opacity-0 transition hover:bg-paper hover:text-ink group-hover:opacity-100"
              >
                <Download className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  remove(d);
                }}
                disabled={pending}
                title="Delete"
                className="flex h-8 w-8 items-center justify-center rounded-full text-muted opacity-0 transition hover:bg-paper hover:text-red-600 group-hover:opacity-100 disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {viewing ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          onClick={() => setViewing(null)}
        >
          <div
            className="flex h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-line bg-paper shadow-lift"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b border-line px-4 py-3">
              <FileText className="h-4 w-4 shrink-0 text-faint" />
              <p className="min-w-0 flex-1 truncate text-[13px] font-medium text-ink">{viewing.name}</p>
              <button
                onClick={() => download(viewing.path)}
                title="Download"
                className="flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-canvas hover:text-ink"
              >
                <Download className="h-4 w-4" />
              </button>
              <button
                onClick={() => remove(viewing)}
                title="Delete"
                className="flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-canvas hover:text-red-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
              <button
                onClick={() => setViewing(null)}
                title="Close"
                className="flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-canvas hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1 bg-canvas">
              {!viewUrl ? (
                <div className="flex h-full items-center justify-center text-faint">
                  <Loader2 className="h-5 w-5 animate-spin" />
                </div>
              ) : kindOf(viewing) === "image" ? (
                <div className="flex h-full items-center justify-center overflow-auto p-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={viewUrl} alt={viewing.name} className="max-h-full max-w-full object-contain" />
                </div>
              ) : kindOf(viewing) === "pdf" || kindOf(viewing) === "text" ? (
                <iframe src={viewUrl} title={viewing.name} className="h-full w-full border-0" />
              ) : kindOf(viewing) === "office" ? (
                <iframe
                  src={`https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(viewUrl)}`}
                  title={viewing.name}
                  className="h-full w-full border-0"
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
                  <FileText className="h-8 w-8 text-faint" />
                  <p className="text-[13px] text-muted">Preview isn&apos;t available for this file type.</p>
                  <button
                    onClick={() => download(viewing.path)}
                    className="rounded-full bg-paper px-4 py-2 text-[13px] font-medium text-ink shadow-button hover:bg-canvas"
                  >
                    Download
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
