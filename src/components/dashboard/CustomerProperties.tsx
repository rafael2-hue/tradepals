"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Plus } from "@/lib/icons";
import { Menu, MenuButton, MenuItems } from "./Menu";
import Avatar from "./Avatar";
import { assignContact } from "@/app/dashboard/customers/actions";
import type { StaffLite } from "@/lib/jobs-types";

/**
 * Customer Properties (WEB-242) — editable FIELDS ONLY: Owner / assigned-to (team
 * CRM) + Created / Updated. Record actions (Merge / Delete) live in the header
 * "..." overflow, not here (WEB-250 Round 2 — mirrors Jobs).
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
}: {
  contactId: string;
  staff: StaffLite[];
  assignedTo: string | null;
  ownerName: string;
  createdAt: string | null;
  updatedAt: string | null;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();

  const run = (fn: () => Promise<{ error: string | null }>) =>
    start(async () => {
      await fn();
      router.refresh();
    });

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
    </dl>
  );
}
