"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { DotsThree, Pencil, Copy, Link as LinkIcon, Trash2, Loader2 } from "@/lib/icons";
import { Menu, MenuButton, MenuItems } from "./Menu";
import Button from "./Button";
import { duplicateJob, deleteJob } from "@/app/dashboard/jobs/actions";
import { toast } from "@/lib/toast";
import Tip from "./Tip";

/**
 * Record-level action overflow on the job detail (WEB-213) — the kebab in the header
 * action cluster (#9): Edit (focus the title), Duplicate, Copy link, Delete (confirmed).
 * Radix dropdown (dismissible/exclusive); destructive Delete behind a confirm dialog.
 */
const ITEM = "flex w-full items-center gap-2.5 px-4 py-2 text-[13px] text-muted transition-colors hover:bg-canvas hover:text-ink";

export default function JobRecordMenu({ jobId }: { jobId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [confirming, setConfirming] = useState(false);

  function copyLink() {
    void navigator.clipboard?.writeText(`${window.location.origin}/dashboard/jobs/${jobId}`);
    toast.success("Link copied");
  }
  function edit() {
    document.getElementById("job-title")?.click();
  }
  function duplicate() {
    start(async () => {
      const r = await duplicateJob(jobId);
      if (r.jobId) router.push(`/dashboard/jobs/${r.jobId}`);
    });
  }
  function remove() {
    start(async () => {
      const r = await deleteJob(jobId);
      if (r.error) {
        setConfirming(false);
        toast.error(r.error);
      } else router.push("/dashboard/jobs");
    });
  }

  return (
    <>
      <Menu>
        <MenuButton
          aria-label="Job actions"
          className="group/tip relative flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-ink/5 hover:text-ink data-[open]:bg-ink/5 data-[open]:text-ink active:bg-ink/10"
        >
          <DotsThree className="h-4 w-4" />
          <Tip label="More" align="end" />
        </MenuButton>
        <MenuItems align="end" width={200}>
          <button onClick={edit} className={ITEM}>
            <Pencil className="h-4 w-4" /> Edit
          </button>
          <button onClick={duplicate} className={ITEM}>
            <Copy className="h-4 w-4" /> Duplicate
          </button>
          <button onClick={copyLink} className={ITEM}>
            <LinkIcon className="h-4 w-4" /> Copy link
          </button>
          <div className="my-1 h-px bg-line" />
          <button
            onClick={() => setConfirming(true)}
            className="flex w-full items-center gap-2.5 px-4 py-2 text-[13px] text-red-600 transition-colors hover:bg-red-50"
          >
            <Trash2 className="h-4 w-4" /> Delete
          </button>
        </MenuItems>
      </Menu>

      {confirming ? (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setConfirming(false)} aria-hidden />
          <div className="relative z-[81] w-full max-w-[380px] rounded-2xl border border-line bg-canvas p-5 shadow-lift">
            <p className="text-[14px] font-medium text-ink">Delete this job?</p>
            <p className="mt-1 text-[13px] text-muted">This permanently removes the job and can&apos;t be undone.</p>
            <div className="mt-4 flex justify-end gap-2">
              <Button onClick={() => setConfirming(false)}>Cancel</Button>
              <Button variant="danger" onClick={remove} disabled={pending}>
                {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null} Delete
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
