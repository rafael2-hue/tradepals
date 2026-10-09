"use client";

import { FileText, Download } from "@/lib/icons";
import { createClient } from "@/lib/supabase/client";
import type { DocItem } from "@/lib/documents";

/**
 * Read-only list of a customer's linked documents on the customer 360 view
 * (WEB-252). Files live in the private `documents` bucket; clicking opens a
 * short-lived signed URL. No upload/delete here — this is a surfacing view of
 * files already linked to the contact or one of their jobs (managed on the
 * Job record or the Document Folder).
 */
function fmtSize(n: number | null): string {
  if (!n) return "";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export default function CustomerDocuments({ docs }: { docs: DocItem[] }) {
  async function open(path: string) {
    const supabase = createClient();
    const { data } = await supabase.storage.from("documents").createSignedUrl(path, 60);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank", "noopener");
  }

  if (docs.length === 0) return <p className="text-[13px] text-faint">No documents yet.</p>;

  return (
    <ul className="-mx-2">
      {docs.map((d) => {
        const jobLink = d.links.find((l) => l.type === "job");
        return (
          <li key={d.id} className="group flex items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-ink/5">
            <FileText className="h-4 w-4 shrink-0 text-faint" />
            <button onClick={() => open(d.path)} className="min-w-0 flex-1 text-left">
              <span className="block truncate text-[13px] font-medium text-ink hover:underline">{d.name}</span>
              <span className="text-[12px] text-faint">
                {d.kind === "receipt" ? "Receipt · " : null}
                {jobLink ? `${jobLink.name} · ` : null}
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
          </li>
        );
      })}
    </ul>
  );
}
