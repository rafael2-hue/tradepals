"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Plus, Trash2, Merge } from "@/lib/icons";
import { Menu, MenuButton, MenuItems } from "./Menu";
import Avatar from "./Avatar";
import { assignContact, mergeContacts, deleteContact } from "@/app/dashboard/customers/actions";
import type { StaffLite } from "@/lib/jobs-types";

/**
 * Customer Properties (WEB-242) — Owner / assigned-to (team CRM) + created/updated,
 * with merge-duplicate + delete folded in. Mirrors JobProperties' inline pickers.
 */
const TRIGGER =
  "flex max-w-full items-center gap-1.5 rounded-md px-1.5 py-0.5 text-[13px] text-ink transition-colors hover:bg-canvas data-[open]:bg-canvas disabled:opacity-50";
const ITEM = "flex w-full items-center justify-between gap-2 px-4 py-2 text-[13px] text-muted hover:bg-canvas hover:text-ink";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function fmtDate(d: string): string {
  const [y, m, day] = d.slice(0, 10).split("-");
  if (!y || !m || !day) return d;
  return `${Number(day)} ${MONTHS[Number(m) - 1] ?? ""} ${y}`;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-[30px] items-center gap-2">
      <dt className="w-24 shrink-0 text-[13px] text-faint">{label}</dt>
      <dd className="min-w-0 flex-1 text-left">{children}</dd>
    </div>
  );
}

function Add({ label }: { label: string }) {
  return (
    <span className="flex items-center gap-1.5 text-faint">
      <Plus className="h-3.5 w-3.5 shrink-0" />
      {label}
    </span>
  );
}

export default function CustomerProperties({
  contactId,
  staff,
  assignedTo,
  ownerName,
  createdAt,
  updatedAt,
  others,
  canDelete,
}: {
  contactId: string;
  staff: StaffLite[];
  assignedTo: string | null;
  ownerName: string;
  createdAt: string | null;
  updatedAt: string | null;
  others: { id: string; name: string }[];
  canDelete: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [mergeId, setMergeId] = useState("");

  const run = (fn: () => Promise<{ error: string | null }>) =>
    start(async () => {
      await fn();
      router.refresh();
    });

  function merge() {
    if (!mergeId) return;
    start(async () => {
      await mergeContacts(contactId, mergeId);
      setMergeId("");
      router.refresh();
    });
  }

  function remove() {
    if (!window.confirm("Delete this customer? Their jobs are kept but unlinked.")) return;
    start(async () => {
      const r = await deleteContact(contactId);
      if (!r.error) router.push("/dashboard/customers");
    });
  }

  return (
    <dl className="space-y-1">
      <Row label="Owner">
        {staff.length > 0 ? (
          <Menu>
            <MenuButton className={TRIGGER} disabled={pending}>
              {assignedTo ? (
                <span className="flex items-center gap-1.5">
                  <Avatar name={ownerName} size="xs" />
                  {ownerName}
                </span>
              ) : (
                <Add label="Add owner" />
              )}
            </MenuButton>
            <MenuItems align="start" width={220}>
              {staff.map((s) => (
                <button key={s.id} onClick={() => run(() => assignContact(contactId, s.id))} className={ITEM}>
                  <span className="flex items-center gap-2">
                    <Avatar name={s.name} size="xs" />
                    {s.isSelf ? `${s.name} (you)` : s.name}
                  </span>
                  {assignedTo === s.id ? <Check className="h-3.5 w-3.5 text-ink" /> : null}
                </button>
              ))}
              {assignedTo ? (
                <button onClick={() => run(() => assignContact(contactId, null))} className={ITEM}>
                  Clear owner
                </button>
              ) : null}
            </MenuItems>
          </Menu>
        ) : (
          <span className="px-1.5 text-[13px] text-faint">No team members</span>
        )}
      </Row>

      <Row label="Created">
        <span className="px-1.5 text-[13px] text-ink">{createdAt ? fmtDate(createdAt) : "—"}</span>
      </Row>
      <Row label="Updated">
        <span className="px-1.5 text-[13px] text-ink">{updatedAt ? fmtDate(updatedAt) : "—"}</span>
      </Row>

      {others.length > 0 || canDelete ? (
        <div className="mt-3 space-y-2.5 border-t border-line pt-3">
          {others.length > 0 ? (
            <div className="flex items-center gap-2">
              <Merge className="h-4 w-4 shrink-0 text-faint" />
              <select
                value={mergeId}
                onChange={(e) => setMergeId(e.target.value)}
                className="h-[34px] min-w-0 flex-1 rounded-lg border border-line bg-canvas px-2.5 text-[13px] text-ink outline-none focus:border-brand-400"
              >
                <option value="">Merge a duplicate in…</option>
                {others.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
              <button
                onClick={merge}
                disabled={pending || !mergeId}
                className="h-[34px] shrink-0 rounded-full border border-line bg-paper px-3 text-[13px] font-medium text-ink hover:bg-canvas disabled:opacity-50"
              >
                Merge
              </button>
            </div>
          ) : null}
          {canDelete ? (
            <button
              onClick={remove}
              disabled={pending}
              className="inline-flex items-center gap-1.5 rounded-full border border-red-200 px-3 py-1.5 text-[13px] font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete customer
            </button>
          ) : null}
        </div>
      ) : null}
    </dl>
  );
}
