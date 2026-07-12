"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { DotsThree, Pencil, Copy, Link as LinkIcon, Merge, Trash2, Loader2 } from "@/lib/icons";
import { Menu, MenuButton, MenuItems } from "./Menu";
import { duplicateContact, deleteContact, mergeContacts } from "@/app/dashboard/customers/actions";
import { toast } from "@/lib/toast";

/**
 * Customer detail record-actions overflow (WEB-250 Round 2) — mirrors JobRecordMenu
 * (WEB-213): Edit · Duplicate · Copy link · Merge a duplicate · Delete (confirmed).
 * Merge + Delete moved here out of the Properties panel (Properties = fields only).
 */
const ITEM = "flex w-full items-center gap-2.5 px-4 py-2 text-[13px] text-muted transition-colors hover:bg-canvas hover:text-ink";

export default function CustomerRecordMenu({
  contactId,
  others,
  canDelete,
}: {
  contactId: string;
  others: { id: string; name: string }[];
  canDelete: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [merging, setMerging] = useState(false);
  const [mergeId, setMergeId] = useState("");

  function copyLink() {
    void navigator.clipboard?.writeText(`${window.location.origin}/dashboard/customers/c:${contactId}`);
    toast.success("Link copied");
  }
  function edit() {
    document.getElementById("customer-name")?.click();
  }
  function duplicate() {
    start(async () => {
      const r = await duplicateContact(contactId);
      if (r.id) router.push(`/dashboard/customers/c:${r.id}`);
    });
  }
  function doMerge() {
    if (!mergeId) return;
    start(async () => {
      await mergeContacts(contactId, mergeId);
      setMergeId("");
      setMerging(false);
      router.refresh();
    });
  }
  function remove() {
    start(async () => {
      const r = await deleteContact(contactId);
      if (!r.error) router.push("/dashboard/customers");
    });
  }

  return (
    <>
      <Menu>
        <MenuButton
          title="Customer actions"
          aria-label="Customer actions"
          className="flex h-8 w-8 items-center justify-center rounded-full bg-paper text-muted shadow-button transition-colors hover:text-ink data-[open]:text-ink"
        >
          <DotsThree className="h-4 w-4" />
        </MenuButton>
        <MenuItems align="end" width={210}>
          <button onClick={edit} className={ITEM}>
            <Pencil className="h-4 w-4" /> Edit
          </button>
          <button onClick={duplicate} className={ITEM}>
            <Copy className="h-4 w-4" /> Duplicate
          </button>
          <button onClick={copyLink} className={ITEM}>
            <LinkIcon className="h-4 w-4" /> Copy link
          </button>
          {others.length > 0 ? (
            <button onClick={() => setMerging(true)} className={ITEM}>
              <Merge className="h-4 w-4" /> Merge a duplicate
            </button>
          ) : null}
          {canDelete ? (
            <>
              <div className="my-1 h-px bg-line" />
              <button
                onClick={() => setConfirming(true)}
                className="flex w-full items-center gap-2.5 px-4 py-2 text-[13px] text-red-600 transition-colors hover:bg-red-50"
              >
                <Trash2 className="h-4 w-4" /> Delete
              </button>
            </>
          ) : null}
        </MenuItems>
      </Menu>

      {merging ? (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setMerging(false)} aria-hidden />
          <div className="relative z-[81] w-full max-w-[380px] rounded-2xl border border-line bg-canvas p-5 shadow-lift">
            <p className="text-[14px] font-medium text-ink">Merge a duplicate in</p>
            <p className="mt-1 text-[13px] text-muted">Moves the chosen customer&apos;s jobs into this one, then deletes it.</p>
            <select
              value={mergeId}
              onChange={(e) => setMergeId(e.target.value)}
              className="mt-3 h-[38px] w-full rounded-lg border border-line bg-canvas px-2.5 text-[13px] text-ink outline-none focus:border-ink/40"
            >
              <option value="">Pick a customer…</option>
              {others.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
            <div className="mt-4 flex justify-end gap-2">
              <button onClick={() => setMerging(false)} className="rounded-full px-3 py-1.5 text-[13px] font-medium text-muted hover:text-ink">
                Cancel
              </button>
              <button
                onClick={doMerge}
                disabled={pending || !mergeId}
                className="flex items-center gap-1.5 rounded-full bg-ink px-4 py-1.5 text-[13px] font-medium text-paper hover:bg-ink-700 disabled:opacity-50"
              >
                {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Merge
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {confirming ? (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setConfirming(false)} aria-hidden />
          <div className="relative z-[81] w-full max-w-[380px] rounded-2xl border border-line bg-canvas p-5 shadow-lift">
            <p className="text-[14px] font-medium text-ink">Delete this customer?</p>
            <p className="mt-1 text-[13px] text-muted">Their jobs are kept but unlinked. This can&apos;t be undone.</p>
            <div className="mt-4 flex justify-end gap-2">
              <button onClick={() => setConfirming(false)} className="rounded-full px-3 py-1.5 text-[13px] font-medium text-muted hover:text-ink">
                Cancel
              </button>
              <button
                onClick={remove}
                disabled={pending}
                className="flex items-center gap-1.5 rounded-full bg-red-600 px-4 py-1.5 text-[13px] font-medium text-white hover:bg-red-700 disabled:opacity-50"
              >
                {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Delete
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
