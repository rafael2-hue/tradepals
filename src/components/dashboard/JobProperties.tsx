"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check } from "@/lib/icons";
import { Menu, MenuButton, MenuItems } from "./Menu";
import {
  reassignJob,
  updateJobMeta,
  markComplete,
  markInvoiced,
  markPaid,
} from "@/app/dashboard/jobs/actions";
import type { JobStatus, StaffLite } from "@/lib/jobs-types";

/**
 * Editable record Properties (WEB-115). Linear-style inline edit: click a value →
 * dismissible popover → it persists. Assignee → assign_job RPC; Status → the
 * existing forward transitions; Priority / Target date / Labels → the job's quote
 * JSONB (updateJobMeta, no schema change). Customer stays a link for now.
 */
const PRIORITIES = ["Urgent", "High", "Medium", "Low"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const VALUE_BTN =
  "rounded-md px-1.5 py-0.5 text-[13px] text-ink transition-colors hover:bg-canvas data-[open]:bg-canvas disabled:opacity-50";
const ITEM = "flex w-full items-center justify-between gap-2 px-4 py-2 text-[13px] text-muted hover:bg-canvas hover:text-ink";

function fmtDate(d: string): string {
  const [y, m, day] = d.split("-");
  if (!y || !m || !day) return d;
  return `${Number(day)} ${MONTHS[Number(m) - 1] ?? ""} ${y}`;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-[28px] items-center justify-between gap-3">
      <dt className="text-[13px] text-faint">{label}</dt>
      <dd className="min-w-0 text-right">{children}</dd>
    </div>
  );
}

export default function JobProperties({
  jobId,
  staff,
  assignedTo,
  assigneeName,
  statusLabel,
  statusTone,
  status,
  completed,
  value,
  canViewMoney,
  customer,
  priority,
  targetDate,
  labels: initialLabels,
}: {
  jobId: string;
  staff: StaffLite[];
  assignedTo: string | null;
  assigneeName: string;
  statusLabel: string;
  statusTone: string;
  status: JobStatus;
  completed: boolean;
  value: number;
  canViewMoney: boolean;
  customer: string;
  priority: string | null;
  targetDate: string | null;
  labels: string[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [labels, setLabels] = useState<string[]>(initialLabels);
  const [draft, setDraft] = useState("");

  const run = (fn: () => Promise<{ error: string | null }>) =>
    start(async () => {
      await fn();
      router.refresh();
    });

  const setMeta = (patch: { priority?: string | null; targetDate?: string | null; labels?: string[] }) =>
    run(() => updateJobMeta(jobId, patch));

  function addLabel() {
    const v = draft.trim();
    if (!v || labels.includes(v)) {
      setDraft("");
      return;
    }
    const next = [...labels, v];
    setLabels(next);
    setDraft("");
    setMeta({ labels: next });
  }
  function removeLabel(l: string) {
    const next = labels.filter((x) => x !== l);
    setLabels(next);
    setMeta({ labels: next });
  }

  const statusOptions: { label: string; fn: (id: string) => Promise<{ error: string | null }> }[] = [];
  if (!completed) statusOptions.push({ label: "Mark complete", fn: markComplete });
  if (canViewMoney && value > 0 && status !== "invoiced" && status !== "paid")
    statusOptions.push({ label: "Mark invoiced", fn: markInvoiced });
  if (canViewMoney && status !== "paid") statusOptions.push({ label: "Mark as paid", fn: markPaid });

  return (
    <dl className="space-y-1.5">
      {/* Status */}
      <Row label="Status">
        <Menu>
          <MenuButton
            disabled={pending || statusOptions.length === 0}
            className="rounded-md p-0.5 transition-colors hover:bg-canvas data-[open]:bg-canvas disabled:cursor-default"
          >
            <span className={`rounded-full px-2 py-0.5 text-[12px] font-medium ${statusTone}`}>{statusLabel}</span>
          </MenuButton>
          {statusOptions.length > 0 ? (
            <MenuItems align="end" width={190}>
              {statusOptions.map((o) => (
                <button key={o.label} onClick={() => run(() => o.fn(jobId))} className={ITEM}>
                  {o.label}
                </button>
              ))}
            </MenuItems>
          ) : null}
        </Menu>
      </Row>

      {/* Priority */}
      <Row label="Priority">
        <Menu>
          <MenuButton className={VALUE_BTN} disabled={pending}>
            {priority ?? <span className="text-faint">—</span>}
          </MenuButton>
          <MenuItems align="end" width={170}>
            {PRIORITIES.map((p) => (
              <button key={p} onClick={() => setMeta({ priority: p })} className={ITEM}>
                <span>{p}</span>
                {priority === p ? <Check className="h-3.5 w-3.5 text-brand-600" /> : null}
              </button>
            ))}
            <button onClick={() => setMeta({ priority: null })} className={`${ITEM} text-faint`}>
              None
            </button>
          </MenuItems>
        </Menu>
      </Row>

      {/* Target date */}
      <Row label="Target date">
        <Menu>
          <MenuButton className={VALUE_BTN} disabled={pending}>
            {targetDate ? fmtDate(targetDate) : <span className="text-faint">—</span>}
          </MenuButton>
          <MenuItems align="end" width={230} closeOnClick={false} className="p-2">
            <input
              type="date"
              defaultValue={targetDate ?? ""}
              onChange={(e) => setMeta({ targetDate: e.target.value || null })}
              className="w-full rounded-lg border border-line bg-canvas px-2.5 py-2 text-[13px] text-ink outline-none focus:border-brand-400"
            />
            {targetDate ? (
              <button onClick={() => setMeta({ targetDate: null })} className="mt-1 w-full rounded-lg px-2.5 py-1.5 text-left text-[13px] text-muted hover:bg-canvas hover:text-ink">
                Clear date
              </button>
            ) : null}
          </MenuItems>
        </Menu>
      </Row>

      {/* Assignee */}
      <Row label="Assignee">
        {staff.length > 0 ? (
          <Menu>
            <MenuButton className={VALUE_BTN} disabled={pending}>
              {assigneeName}
            </MenuButton>
            <MenuItems align="end" width={220}>
              {staff.map((s) => (
                <button
                  key={s.id}
                  onClick={() => run(() => reassignJob(jobId, s.id))}
                  className={ITEM}
                >
                  <span>{s.isSelf ? `${s.name} (you)` : s.name}</span>
                  {assignedTo === s.id ? <Check className="h-3.5 w-3.5 text-brand-600" /> : null}
                </button>
              ))}
            </MenuItems>
          </Menu>
        ) : (
          <span className="px-1.5 text-[13px] text-ink">{assigneeName}</span>
        )}
      </Row>

      {/* Customer */}
      <Row label="Customer">
        <span className="px-1.5 text-[13px] text-ink">{customer}</span>
      </Row>

      {/* Labels */}
      <Row label="Labels">
        <Menu>
          <MenuButton className={VALUE_BTN} disabled={pending}>
            {labels.length > 0 ? (
              `${labels.length} label${labels.length > 1 ? "s" : ""}`
            ) : (
              <span className="text-faint">—</span>
            )}
          </MenuButton>
          <MenuItems align="end" width={240} closeOnClick={false} className="p-2">
            {labels.length > 0 ? (
              <div className="mb-2 flex flex-wrap gap-1.5">
                {labels.map((l) => (
                  <button
                    key={l}
                    onClick={() => removeLabel(l)}
                    className="flex items-center gap-1 rounded-full border border-line px-2 py-0.5 text-[12px] text-muted hover:text-ink"
                    title="Remove"
                  >
                    {l} ✕
                  </button>
                ))}
              </div>
            ) : null}
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addLabel();
                }
              }}
              placeholder="Add a label…"
              className="w-full rounded-lg border border-line bg-canvas px-2.5 py-2 text-[13px] text-ink outline-none focus:border-brand-400"
            />
          </MenuItems>
        </Menu>
      </Row>
    </dl>
  );
}
