"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronDown } from "@/lib/icons";
import { Menu, MenuButton, MenuItems } from "./Menu";
import { updateProjectStatus, updateProject } from "@/app/dashboard/projects/actions";
import { PROJECT_STATUS_META, PROJECT_STATUSES, type ProjectStatus } from "@/lib/projects-types";

const ITEM = "flex w-full items-center justify-between gap-2 px-4 py-2 text-[13px] text-muted hover:bg-canvas hover:text-ink";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-[30px] items-center gap-2">
      <dt className="w-28 shrink-0 text-[13px] text-faint">{label}</dt>
      <dd className="min-w-0 flex-1 text-left">{children}</dd>
    </div>
  );
}

function fmt(d: string | null): string {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export default function ProjectProperties({
  projectId,
  status,
  statusLabel,
  statusTone,
  clientCompany,
  contactId,
  customerName,
  siteAddress,
  startsOn,
  dueOn,
  contacts,
}: {
  projectId: string;
  status: ProjectStatus;
  statusLabel: string;
  statusTone: string;
  clientCompany: string | null;
  contactId: string | null;
  customerName: string | null;
  siteAddress: string | null;
  startsOn: string | null;
  dueOn: string | null;
  contacts: { id: string; name: string }[];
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
      <Row label="Status">
        <Menu>
          <MenuButton disabled={pending} className="rounded-md p-0.5 transition-colors hover:bg-canvas data-[open]:bg-canvas disabled:opacity-50">
            <span className={`rounded-full px-2 py-0.5 text-[12px] font-medium ${statusTone}`}>{statusLabel}</span>
          </MenuButton>
          <MenuItems align="start" width={190}>
            {PROJECT_STATUSES.map((s) => (
              <button key={s} onClick={() => run(() => updateProjectStatus(projectId, s))} className={ITEM}>
                <span>{PROJECT_STATUS_META[s].label}</span>
                {status === s ? <Check className="h-3.5 w-3.5 text-ink" /> : null}
              </button>
            ))}
          </MenuItems>
        </Menu>
      </Row>

      <Row label="Customer">
        {contacts.length > 0 ? (
          <Menu>
            <MenuButton
              disabled={pending}
              className="flex max-w-full items-center gap-1.5 rounded-md px-1.5 py-0.5 text-[13px] text-ink transition-colors hover:bg-canvas data-[open]:bg-canvas disabled:opacity-50"
            >
              <span className={customerName ? "text-ink" : "text-faint"}>{customerName || "Set customer"}</span>
              <ChevronDown className="h-3.5 w-3.5 text-faint" />
            </MenuButton>
            <MenuItems align="start" width={240} className="max-h-56 overflow-y-auto">
              <button onClick={() => run(() => updateProject(projectId, { contactId: null }))} className={ITEM}>
                <span className="text-faint">None</span>
                {!contactId ? <Check className="h-3.5 w-3.5 text-ink" /> : null}
              </button>
              {contacts.map((c) => (
                <button key={c.id} onClick={() => run(() => updateProject(projectId, { contactId: c.id }))} className={ITEM}>
                  <span>{c.name}</span>
                  {contactId === c.id ? <Check className="h-3.5 w-3.5 text-ink" /> : null}
                </button>
              ))}
            </MenuItems>
          </Menu>
        ) : (
          <span className="px-1.5 text-[13px] text-faint">—</span>
        )}
      </Row>

      <Row label="Client">
        <span className="px-1.5 text-[13px] text-ink">{clientCompany || "—"}</span>
      </Row>
      <Row label="Site">
        <span className="px-1.5 text-[13px] text-ink">{siteAddress || "—"}</span>
      </Row>
      <Row label="Starts">
        <span className="px-1.5 text-[13px] text-ink">{fmt(startsOn)}</span>
      </Row>
      <Row label="Due">
        <span className="px-1.5 text-[13px] text-ink">{fmt(dueOn)}</span>
      </Row>
    </dl>
  );
}
