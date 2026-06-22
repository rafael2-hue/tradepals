"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { Menu, MenuButton, MenuItems } from "./Menu";
import { reassignJob } from "@/app/dashboard/jobs/actions";
import type { StaffLite } from "@/lib/jobs-types";

/**
 * Editable record Properties (WEB-115). Linear-style inline edit: click a value →
 * dismissible popover → it persists. Assignee is wired to the assign_job RPC
 * (reassignJob). Status stays a chip (edited via the main-panel actions);
 * Priority / Target date / Labels are pending a persistence decision (no columns
 * yet) and render read-only for now.
 */
function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-[13px] text-faint">{label}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  );
}

const VALUE_BTN =
  "rounded-md px-2 py-0.5 text-[13px] text-ink transition-colors hover:bg-canvas data-[open]:bg-canvas disabled:opacity-50";

export default function JobProperties({
  jobId,
  staff,
  assignedTo,
  assigneeName,
  statusLabel,
  statusTone,
  customer,
}: {
  jobId: string;
  staff: StaffLite[];
  assignedTo: string | null;
  assigneeName: string;
  statusLabel: string;
  statusTone: string;
  customer: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();

  function assign(id: string) {
    start(async () => {
      await reassignJob(jobId, id);
      router.refresh();
    });
  }

  return (
    <dl className="space-y-1.5">
      <Row label="Status">
        <span className={`rounded-full px-2 py-0.5 text-[12px] font-medium ${statusTone}`}>{statusLabel}</span>
      </Row>
      <Row label="Priority">
        <span className="px-2 text-[13px] text-faint">—</span>
      </Row>
      <Row label="Target date">
        <span className="px-2 text-[13px] text-faint">—</span>
      </Row>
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
                  onClick={() => assign(s.id)}
                  className="flex w-full items-center justify-between gap-2 px-4 py-2 text-[13px] text-muted hover:bg-canvas hover:text-ink"
                >
                  <span>{s.isSelf ? `${s.name} (you)` : s.name}</span>
                  {assignedTo === s.id ? <Check className="h-3.5 w-3.5 text-brand-600" /> : null}
                </button>
              ))}
            </MenuItems>
          </Menu>
        ) : (
          <span className="px-2 text-[13px] text-ink">{assigneeName}</span>
        )}
      </Row>
      <Row label="Customer">
        <span className="px-2 text-[13px] text-ink">{customer}</span>
      </Row>
      <Row label="Labels">
        <span className="px-2 text-[13px] text-faint">—</span>
      </Row>
    </dl>
  );
}
