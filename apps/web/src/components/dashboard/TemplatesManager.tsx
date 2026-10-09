"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Upload, Loader2, Trash2, Pencil, Check } from "@/lib/icons";
import { createBlueprintFromImage, renameBlueprint, deleteBlueprint } from "@/app/dashboard/certificates/actions";
import type { Blueprint } from "@/lib/cert-templates";

async function fileToBase64(file: File): Promise<{ base64: string; mime: string }> {
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return { base64: btoa(bin), mime: file.type || "image/jpeg" };
}

/** My Templates library (WEB-61): create-by-scan + rename + delete blueprints. */
export default function TemplatesManager({ blueprints }: { blueprints: Blueprint[] }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");

  async function onCreate(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const { base64, mime } = await fileToBase64(file);
      const res = await createBlueprintFromImage(base64, mime, file.name.replace(/\.[^.]+$/, "") || "Template");
      if (res.error) setError(res.error);
      else router.refresh();
    } catch {
      setError("Couldn't read that image.");
    }
    setBusy(false);
  }

  function saveRename(id: string) {
    const name = editName.trim();
    if (!name) {
      setEditingId(null);
      return;
    }
    start(async () => {
      const r = await renameBlueprint(id, name);
      setEditingId(null);
      if (!r.error) router.refresh();
    });
  }

  function remove(id: string) {
    if (!window.confirm("Delete this template? Certificates already created from it are kept.")) return;
    setError(null);
    start(async () => {
      const r = await deleteBlueprint(id);
      if (r.error) setError(r.error);
      else router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <section className="rounded-[18px] border border-dashed border-line bg-paper p-5">
        <h2 className="text-[13px] font-semibold text-ink">Create a template</h2>
        <p className="mt-0.5 text-[13px] text-faint">
          Upload a blank certificate / form — we detect its fillable fields so you can reuse the layout. Fill it in on the app.
        </p>
        <input ref={fileRef} type="file" accept="image/*" onChange={onCreate} className="hidden" />
        <button
          onClick={() => fileRef.current?.click()}
          disabled={busy}
          className="mt-3 inline-flex h-[44px] items-center gap-2 rounded-full bg-primary px-5 text-[13px] font-medium text-white hover:bg-primary-hover disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} Upload a blank form
        </button>
        {error ? <p className="mt-3 text-[13px] text-red-600">{error}</p> : null}
      </section>

      <section className="overflow-hidden rounded-[18px] border border-line bg-paper">
        <h2 className="px-5 pt-5 text-[13px] font-semibold text-ink">
          My templates <span className="text-faint">· {blueprints.length}</span>
        </h2>
        {blueprints.length === 0 ? (
          <p className="px-5 py-8 text-center text-[13px] text-faint">No templates yet. Upload a blank form to create one.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {blueprints.map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                <div className="min-w-0 flex-1">
                  {editingId === b.id ? (
                    <div className="flex items-center gap-2">
                      <input
                        autoFocus
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && saveRename(b.id)}
                        className="h-[36px] w-full max-w-xs rounded-lg border border-line bg-canvas px-2.5 text-[13px] text-ink outline-none focus:border-ink/40"
                      />
                      <button onClick={() => saveRename(b.id)} className="rounded-full p-2 text-green-600 hover:bg-ink/5 transition-colors active:bg-ink/10" aria-label="Save name">
                        <Check className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <p className="truncate text-[13px] text-ink">{b.name}</p>
                  )}
                  <p className="text-[12px] text-faint">
                    {b.fieldCount} field{b.fieldCount === 1 ? "" : "s"}
                    {b.createdAt ? ` · ${new Date(b.createdAt).toLocaleDateString("en-GB")}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    onClick={() => {
                      setEditingId(b.id);
                      setEditName(b.name);
                    }}
                    className="rounded-full p-2 text-faint hover:bg-ink/5 hover:text-ink transition-colors active:bg-ink/10"
                    aria-label="Rename"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button onClick={() => remove(b.id)} className="rounded-full p-2 text-faint hover:bg-ink/5 hover:text-red-600 transition-colors active:bg-ink/10" aria-label="Delete">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
