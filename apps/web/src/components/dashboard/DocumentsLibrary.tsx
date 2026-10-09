"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Upload, FileText, Download, Trash2, Loader2, Folder, X, Plus, Tag, Check, ArrowRight, Link } from "@/lib/icons";
import { createClient } from "@/lib/supabase/client";
import {
  addDocument,
  deleteDocument,
  createFolder,
  renameFolder,
  deleteFolder,
  moveDocument,
  setDocumentTags,
  linkDocument,
} from "@/app/dashboard/documents/actions";
import { RowDots, CMItem, CMSub, CMSep } from "./ContextMenu";
import { LabelChip } from "./StatusBadge";
import type { DocItem, Folder as FolderT, DocLink, DocLinkType, LinkTargets } from "@/lib/documents";

const LINK_LABEL: Record<DocLinkType, string> = { job: "Job", project: "Project", customer: "Customer" };

/** Document Folder library (WEB-128 / WEB-148 / WEB-261): upload, folders + tags, preview, download, delete. */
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

/** Rail row — selected = subtle grey highlight (design #2), never an onyx/blue fill. */
function railClass(active: boolean): string {
  return `flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] transition-colors ${
    active ? "bg-canvas font-medium text-ink" : "text-muted hover:bg-canvas hover:text-ink"
  }`;
}

/** "Move to" submenu for a document. */
function MoveSub({ docFolderId, folders, onMove }: { docFolderId: string | null; folders: FolderT[]; onMove: (fid: string | null) => void }) {
  return (
    <CMSub icon={Folder} label="Move to">
      <CMItem onSelect={() => onMove(null)}>
        <span className="flex w-full items-center justify-between gap-2">
          Unfiled
          {docFolderId === null ? <Check className="h-3.5 w-3.5 text-ink" /> : null}
        </span>
      </CMItem>
      {folders.map((f) => (
        <CMItem key={f.id} onSelect={() => onMove(f.id)}>
          <span className="flex w-full items-center justify-between gap-2">
            {f.name}
            {docFolderId === f.id ? <Check className="h-3.5 w-3.5 text-ink" /> : null}
          </span>
        </CMItem>
      ))}
    </CMSub>
  );
}

/** Tag editor submenu — add (type + Enter) / remove (click a chip); persists live. */
function TagSub({ value, onPersist }: { value: string[]; onPersist: (next: string[]) => void }) {
  const [tags, setTags] = useState<string[]>(value);
  const [draft, setDraft] = useState("");
  function apply(next: string[]) {
    setTags(next);
    onPersist(next);
  }
  return (
    <CMSub icon={Tag} label="Tags" preview={tags.length ? String(tags.length) : undefined}>
      <div className="p-1.5">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Enter") {
              const v = draft.trim();
              if (v && !tags.includes(v)) apply([...tags, v]);
              setDraft("");
            }
          }}
          placeholder="Add a tag…"
          className="w-full rounded-lg border border-line bg-canvas px-2 py-1.5 text-[13px] text-ink outline-none focus:border-ink/40"
        />
        {tags.length > 0 ? (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {tags.map((t) => (
              <button
                key={t}
                onClick={(e) => {
                  e.stopPropagation();
                  apply(tags.filter((x) => x !== t));
                }}
                className="flex items-center gap-1 rounded-md border border-line px-1.5 py-0.5 transition-colors hover:bg-canvas"
              >
                <LabelChip name={t} size="sm" />
                <X className="h-3 w-3 text-faint" />
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </CMSub>
  );
}

/** "Link to" submenu — search jobs/projects/customers; chips = current links (click to unlink). */
function LinkSub({
  links,
  targets,
  onLink,
}: {
  links: DocLink[];
  targets: LinkTargets;
  onLink: (type: DocLinkType, id: string | null) => void;
}) {
  const [q, setQ] = useState("");
  const all: DocLink[] = [...targets.jobs, ...targets.projects, ...targets.customers];
  const ql = q.trim().toLowerCase();
  const filtered = ql ? all.filter((r) => r.name.toLowerCase().includes(ql)) : all.slice(0, 8);
  const linkedSet = new Set(links.map((l) => `${l.type}:${l.id}`));
  return (
    <CMSub icon={Link} label="Link to" preview={links.length ? String(links.length) : undefined}>
      <div className="w-64 p-1.5">
        {links.length > 0 ? (
          <div className="mb-1.5 flex flex-wrap gap-1">
            {links.map((l) => (
              <button
                key={`${l.type}:${l.id}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onLink(l.type, null);
                }}
                className="flex items-center gap-1 rounded-md border border-line px-1.5 py-0.5 text-[12px] text-muted transition-colors hover:bg-canvas"
              >
                <span className="text-faint">{LINK_LABEL[l.type]}:</span>
                {l.name}
                <X className="h-3 w-3 text-faint" />
              </button>
            ))}
          </div>
        ) : null}
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.stopPropagation()}
          placeholder="Search jobs, projects, customers…"
          className="w-full rounded-lg border border-line bg-canvas px-2 py-1.5 text-[13px] text-ink outline-none focus:border-ink/40"
        />
        <div className="mt-1 max-h-56 overflow-y-auto">
          {filtered.map((r) => (
            <button
              key={`${r.type}:${r.id}`}
              onClick={(e) => {
                e.stopPropagation();
                onLink(r.type, r.id);
              }}
              className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-[13px] text-muted transition-colors hover:bg-canvas hover:text-ink"
            >
              <span className="truncate">
                <span className="text-faint">{LINK_LABEL[r.type]}</span> · {r.name}
              </span>
              {linkedSet.has(`${r.type}:${r.id}`) ? <Check className="h-3.5 w-3.5 shrink-0 text-ink" /> : null}
            </button>
          ))}
          {filtered.length === 0 ? <p className="px-2 py-2 text-[12px] text-faint">No matches.</p> : null}
        </div>
      </div>
    </CMSub>
  );
}

export default function DocumentsLibrary({
  docs,
  folders,
  linkTargets,
  electricianId,
}: {
  docs: DocItem[];
  folders: FolderT[];
  linkTargets: LinkTargets;
  electricianId: string;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Folder + tag + link filters (WEB-261/262). folderSel: null = All · "unfiled" · a folder id.
  const [folderSel, setFolderSel] = useState<string | null>(null);
  const [tag, setTag] = useState<string | null>(null);
  const [linkFilter, setLinkFilter] = useState<DocLinkType | "unlinked" | null>(null);
  const [adding, setAdding] = useState(false);
  const [folderName, setFolderName] = useState("");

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

  const allTags = [...new Set(docs.flatMap((d) => d.tags))].sort((a, b) => a.localeCompare(b));
  const hasUnfiled = docs.some((d) => d.folderId === null);
  const countIn = (fid: string | "unfiled") =>
    docs.filter((d) => (fid === "unfiled" ? d.folderId === null : d.folderId === fid)).length;
  const linkCount = (lf: DocLinkType | "unlinked") =>
    docs.filter((d) => (lf === "unlinked" ? d.links.length === 0 : d.links.some((l) => l.type === lf))).length;
  function matchLink(d: DocItem): boolean {
    if (linkFilter === null) return true;
    if (linkFilter === "unlinked") return d.links.length === 0;
    return d.links.some((l) => l.type === linkFilter);
  }
  const shown = docs.filter(
    (d) =>
      (folderSel === null || (folderSel === "unfiled" ? d.folderId === null : d.folderId === folderSel)) &&
      (tag === null || d.tags.includes(tag)) &&
      matchLink(d),
  );

  function run(fn: () => Promise<{ error: string | null }>) {
    start(async () => {
      await fn();
      router.refresh();
    });
  }

  function addFolder() {
    const name = folderName.trim();
    setAdding(false);
    setFolderName("");
    if (name) run(() => createFolder(name));
  }

  async function onFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const targetFolder = folderSel && folderSel !== "unfiled" ? folderSel : null;
    for (const file of Array.from(files)) {
      const safe = file.name.replace(/[^\w.\-]+/g, "_");
      const path = `${electricianId}/${Date.now()}-${safe}`;
      const { error: upErr } = await supabase.storage.from("documents").upload(path, file, { upsert: false });
      if (upErr) {
        setError(upErr.message);
        continue;
      }
      // Drop new files straight into the selected folder (Unfiled / All → none).
      const res = await addDocument({ name: file.name, path, size: file.size, mime: file.type, folderId: targetFolder });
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
    <div className="flex flex-col gap-6 md:flex-row">
      {/* ── Folder + tag rail — tablet/desktop. Phones get the chip row in Main. ─ */}
      <aside className="w-full shrink-0 space-y-5 max-md:hidden md:w-52">
        <button
          onClick={() => {
            setFolderSel(null);
            setTag(null);
            setLinkFilter(null);
          }}
          className={railClass(folderSel === null && tag === null && linkFilter === null)}
        >
          <Folder className="h-4 w-4 shrink-0" />
          <span className="flex-1">All documents</span>
          <span className="text-[12px] text-faint">{docs.length}</span>
        </button>

        <div>
          <p className="mb-1 px-2.5 text-[11px] font-medium text-faint">Folders</p>
          <div className="space-y-0.5">
            {folders.map((f) => (
              <div key={f.id} className="group flex items-center">
                <button onClick={() => setFolderSel(f.id)} className={railClass(folderSel === f.id)}>
                  <Folder className="h-4 w-4 shrink-0" />
                  <span className="flex-1 truncate">{f.name}</span>
                  <span className="text-[12px] text-faint">{countIn(f.id)}</span>
                </button>
                <span onClick={(e) => e.stopPropagation()}>
                  <RowDots
                    menu={
                      <>
                        <CMItem
                          onSelect={() => {
                            const n = window.prompt("Rename folder", f.name);
                            if (n && n.trim()) run(() => renameFolder(f.id, n));
                          }}
                        >
                          Rename
                        </CMItem>
                        <CMItem
                          danger
                          onSelect={() => {
                            if (window.confirm(`Delete "${f.name}"? Its files become Unfiled.`)) {
                              if (folderSel === f.id) setFolderSel(null);
                              run(() => deleteFolder(f.id));
                            }
                          }}
                        >
                          Delete
                        </CMItem>
                      </>
                    }
                  />
                </span>
              </div>
            ))}

            {hasUnfiled ? (
              <button onClick={() => setFolderSel("unfiled")} className={railClass(folderSel === "unfiled")}>
                <Folder className="h-4 w-4 shrink-0 opacity-50" />
                <span className="flex-1">Unfiled</span>
                <span className="text-[12px] text-faint">{countIn("unfiled")}</span>
              </button>
            ) : null}

            {adding ? (
              <input
                autoFocus
                value={folderName}
                onChange={(e) => setFolderName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") addFolder();
                  if (e.key === "Escape") {
                    setAdding(false);
                    setFolderName("");
                  }
                }}
                onBlur={addFolder}
                placeholder="Folder name…"
                className="w-full rounded-lg border border-line bg-canvas px-2.5 py-1.5 text-[13px] text-ink outline-none focus:border-ink/40"
              />
            ) : (
              <button
                onClick={() => setAdding(true)}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] text-faint transition-colors hover:bg-canvas hover:text-ink"
              >
                <Plus className="h-4 w-4 shrink-0" />
                New folder
              </button>
            )}
          </div>
        </div>

        {allTags.length > 0 ? (
          <div>
            <p className="mb-1 px-2.5 text-[11px] font-medium text-faint">Tags</p>
            <div className="space-y-0.5">
              {allTags.map((t) => (
                <button key={t} onClick={() => setTag(tag === t ? null : t)} className={railClass(tag === t)}>
                  <Tag className="h-4 w-4 shrink-0" />
                  <span className="flex-1 truncate">{t}</span>
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <div>
          <p className="mb-1 px-2.5 text-[11px] font-medium text-faint">Linked</p>
          <div className="space-y-0.5">
            {(["job", "project", "customer", "unlinked"] as const).map((lf) => (
              <button
                key={lf}
                onClick={() => setLinkFilter(linkFilter === lf ? null : lf)}
                className={railClass(linkFilter === lf)}
              >
                <Link className="h-4 w-4 shrink-0" />
                <span className="flex-1">{lf === "unlinked" ? "Unlinked" : `${LINK_LABEL[lf]}s`}</span>
                <span className="text-[12px] text-faint">{linkCount(lf)}</span>
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* ── Main ──────────────────────────────────────────────────────────── */}
      <div className="min-w-0 flex-1">
        {/* Phones: folders + tags as one scrollable chip row, files straight below. */}
        <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 md:hidden">
          {[
            { key: "all", label: "All", on: folderSel === null && tag === null, pick: () => { setFolderSel(null); setTag(null); setLinkFilter(null); } },
            ...folders.map((f) => ({ key: f.id, label: f.name, on: folderSel === f.id, pick: () => setFolderSel(folderSel === f.id ? null : f.id) })),
            ...(hasUnfiled ? [{ key: "unfiled", label: "Unfiled", on: folderSel === "unfiled", pick: () => setFolderSel(folderSel === "unfiled" ? null : "unfiled") }] : []),
            ...allTags.map((t) => ({ key: "t:" + t, label: "#" + t, on: tag === t, pick: () => setTag(tag === t ? null : t) })),
          ].map((c) => (
            <button
              key={c.key}
              onClick={c.pick}
              className={`shrink-0 whitespace-nowrap rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors ${
                c.on ? "border-ink bg-ink text-paper" : "border-transparent text-ink hover:bg-ink/5"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
        <div className="mb-4 flex items-center gap-3">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            className="inline-flex h-[38px] items-center gap-2 rounded-full px-4 text-[13px] font-medium text-ink transition-colors hover:bg-ink/5 disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            Upload
          </button>
          <input ref={inputRef} type="file" multiple className="hidden" onChange={(e) => onFiles(e.target.files)} />
          {tag ? (
            <button onClick={() => setTag(null)} className="flex items-center gap-1 max-md:hidden text-[13px] text-muted hover:text-ink">
              <X className="h-3.5 w-3.5" /> Tag: {tag}
            </button>
          ) : null}
          {error ? <span className="text-[13px] text-red-600">{error}</span> : null}
        </div>

        {shown.length === 0 ? (
          <div className="flex min-h-[260px] flex-col items-center justify-center rounded-2xl border border-line text-center">
            <Folder className="h-8 w-8 text-faint" />
            <p className="mt-3 text-[15px] font-medium text-ink">
              {docs.length === 0 ? "No documents yet" : "Nothing here"}
            </p>
            <p className="mt-1 max-w-sm text-[13px] text-faint">
              {docs.length === 0
                ? "Upload certificates, quotes, compliance docs, manuals — anything you want one click away."
                : "No documents match this folder/tag."}
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-line">
            {shown.map((d, i) => (
              <div
                key={d.id}
                onClick={() => setViewing(d)}
                className={`group flex cursor-pointer items-center gap-3 px-4 py-3 hover:bg-canvas ${i > 0 ? "border-t border-line" : ""}`}
              >
                <FileText className="h-5 w-5 shrink-0 text-faint" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-medium text-ink md:text-[13px]">{d.name}</p>
                  <p className="text-[12px] text-faint">
                    {fmtSize(d.size)} · {d.createdAtLabel}
                  </p>
                  {d.links.length > 0 ? (
                    <p className="mt-0.5 flex items-center gap-1 truncate text-[12px] text-muted">
                      <Link className="h-3 w-3 shrink-0 text-faint" />
                      {d.links.map((l) => `${LINK_LABEL[l.type]}: ${l.name}`).join(" · ")}
                    </p>
                  ) : null}
                  {d.tags.length > 0 ? (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {d.tags.map((t) => (
                        <LabelChip key={t} name={t} size="sm" />
                      ))}
                    </div>
                  ) : null}
                </div>
                <span onClick={(e) => e.stopPropagation()}>
                  <RowDots
                    menu={
                      <>
                        <CMItem icon={ArrowRight} onSelect={() => setViewing(d)}>
                          Open
                        </CMItem>
                        <MoveSub docFolderId={d.folderId} folders={folders} onMove={(fid) => run(() => moveDocument(d.id, fid))} />
                        <LinkSub links={d.links} targets={linkTargets} onLink={(type, id) => run(() => linkDocument(d.id, type, id))} />
                        <TagSub
                          value={d.tags}
                          onPersist={(next) =>
                            start(async () => {
                              await setDocumentTags(d.id, next);
                              router.refresh();
                            })
                          }
                        />
                        <CMSep />
                        <CMItem icon={Download} onSelect={() => download(d.path)}>
                          Download
                        </CMItem>
                        <CMItem icon={Trash2} danger onSelect={() => remove(d)}>
                          Delete
                        </CMItem>
                      </>
                    }
                  />
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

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
                className="flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-ink/5 hover:text-ink transition-colors active:bg-ink/10"
              >
                <Download className="h-4 w-4" />
              </button>
              <button
                onClick={() => remove(viewing)}
                title="Delete"
                className="flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-ink/5 hover:text-red-600 transition-colors active:bg-ink/10"
              >
                <Trash2 className="h-4 w-4" />
              </button>
              <button
                onClick={() => setViewing(null)}
                title="Close"
                className="flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-ink/5 hover:text-ink transition-colors active:bg-ink/10"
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
                    className="rounded-full px-4 py-2 text-[13px] font-medium text-ink transition-colors hover:bg-ink/5"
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
