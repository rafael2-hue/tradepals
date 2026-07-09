"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronDown } from "@/lib/icons";
import { Menu, MenuButton, MenuItems } from "./Menu";
import { StatusBadge } from "./StatusBadge";
import { updateProjectStatus, updateProject } from "@/app/dashboard/projects/actions";
import { PROJECT_STATUS_META, PROJECT_STATUSES, type ProjectStatus } from "@/lib/projects-types";
import RepeatControl from "./RepeatControl";

const ITEM = "flex w-full items-center justify-between gap-2 px-4 py-2 text-[13px] text-muted hover:bg-canvas hover:text-ink";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-[30px] items-center gap-2">
      <dt className="w-28 shrink-0 text-[13px] text-faint">{label}</dt>
      <dd className="min-w-0 flex-1 text-left">{children}</dd>
    </div>
  );
}

/** Click-to-edit text: shows the value, becomes an input on click, saves on blur/Enter. */
function EditableText({
  value,
  placeholder,
  disabled,
  onSave,
  id,
}: {
  value: string;
  placeholder: string;
  disabled?: boolean;
  onSave: (v: string) => void;
  id?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [v, setV] = useState(value);
  if (editing) {
    return (
      <input
        autoFocus
        value={v}
        onChange={(e) => setV(e.target.value)}
        onBlur={() => {
          setEditing(false);
          if (v.trim() !== value) onSave(v.trim());
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") {
            setV(value);
            setEditing(false);
          }
        }}
        className="w-full rounded-md border border-line bg-canvas px-1.5 py-0.5 text-[13px] text-ink outline-none focus:border-ink/40"
      />
    );
  }
  return (
    <button
      id={id}
      disabled={disabled}
      onClick={() => {
        setV(value);
        setEditing(true);
      }}
      className="w-full truncate rounded-md px-1.5 py-0.5 text-left transition-colors hover:bg-canvas disabled:opacity-50"
    >
      <span className={`text-[13px] ${value ? "text-ink" : "text-faint"}`}>{value || placeholder}</span>
    </button>
  );
}

export default function ProjectProperties({
  projectId,
  name,
  status,
  clientCompany,
  contactId,
  customerName,
  siteAddress,
  startsOn,
  dueOn,
  contacts,
}: {
  projectId: string;
  name: string;
  status: ProjectStatus;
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
  const statusMeta = PROJECT_STATUS_META[status];
  const run = (fn: () => Promise<{ error: string | null }>) =>
    start(async () => {
      await fn();
      router.refresh();
    });

  return (
    <dl className="space-y-1">
      <Row label="Name">
        <EditableText id="project-name" value={name} placeholder="Project name" onSave={(v) => v && run(() => updateProject(projectId, { name: v }))} />
      </Row>

      <Row label="Status">
        <Menu>
          <MenuButton disabled={pending} className="rounded-md p-0.5 transition-colors hover:bg-canvas data-[open]:bg-canvas disabled:opacity-50">
            <StatusBadge {...statusMeta} size="sm" />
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
        <EditableText value={clientCompany ?? ""} placeholder="Add client / contractor" onSave={(v) => run(() => updateProject(projectId, { clientCompany: v }))} />
      </Row>
      <Row label="Site">
        <EditableText value={siteAddress ?? ""} placeholder="Add site address" onSave={(v) => run(() => updateProject(projectId, { siteAddress: v }))} />
      </Row>
      <Row label="Starts">
        <input
          type="date"
          value={startsOn ?? ""}
          disabled={pending}
          onChange={(e) => run(() => updateProject(projectId, { startsOn: e.target.value || null }))}
          className="rounded-md border border-line bg-canvas px-1.5 py-0.5 text-[13px] text-ink outline-none focus:border-ink/40"
        />
      </Row>
      <Row label="Due">
        <input
          type="date"
          value={dueOn ?? ""}
          disabled={pending}
          onChange={(e) => run(() => updateProject(projectId, { dueOn: e.target.value || null }))}
          className="rounded-md border border-line bg-canvas px-1.5 py-0.5 text-[13px] text-ink outline-none focus:border-ink/40"
        />
      </Row>
      {/* Repeat (WEB-208) — self-contained RRULE control; anchor = Starts / Due. */}
      <Row label="Repeat">
        <RepeatControl entity="project" id={projectId} />
      </Row>
    </dl>
  );
}
