"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Plus, Loader2 } from "@/lib/icons";
import { Menu, MenuButton, MenuItems, useMenuClose } from "./Menu";
import Button from "./Button";
import { toast } from "@/lib/toast";
import { StatusBadge } from "./StatusBadge";
import { updateProjectStatus, updateProject, createProjectContact } from "@/app/dashboard/projects/actions";
import { PROJECT_STATUS_META, PROJECT_STATUSES, type ProjectStatus } from "@/lib/projects-types";
import RepeatControl from "./RepeatControl";

const ITEM = "flex w-full items-center justify-between gap-2 px-4 py-2 text-[13px] text-muted hover:bg-canvas hover:text-ink";
const TRIGGER =
  "flex max-w-full items-center gap-1.5 rounded-md px-1.5 py-0.5 text-[13px] text-ink transition-colors hover:bg-canvas data-[open]:bg-canvas disabled:opacity-50";
const PANEL_INPUT =
  "w-full rounded-lg border border-line bg-canvas px-2.5 py-2 text-[13px] text-ink outline-none placeholder:text-faint focus:border-brand-400";

const NEW_CUSTOMER = { name: "", phone: "", email: "", address: "" };
const CUSTOMER_FIELDS = [
  { key: "name", placeholder: "Name (required)", type: "text" },
  { key: "phone", placeholder: "Phone", type: "tel" },
  { key: "email", placeholder: "Email", type: "email" },
  { key: "address", placeholder: "Address", type: "text" },
] as const;

function Add({ label }: { label: string }) {
  return (
    <span className="flex items-center gap-1.5 text-faint">
      <Plus className="h-3.5 w-3.5 shrink-0" />
      {label}
    </span>
  );
}

/**
 * Customer picker + inline create (WEB-448) — the Project-detail twin of the Job's
 * CustomerPanel (WEB-447). Restores the "Create new customer" (name · phone · email ·
 * address) affordance the row lost, without a parallel path: `createProjectContact`
 * writes the contact through the Customers CRM's own `createContact`, then links it
 * with the same `updateProject({ contactId })` the picker uses. Opens straight into
 * the create form on an account with no contacts (nothing to pick).
 */
function CustomerPanel({
  projectId,
  contactId,
  contacts,
}: {
  projectId: string;
  contactId: string | null;
  contacts: { id: string; name: string }[];
}) {
  const router = useRouter();
  const close = useMenuClose();
  const [creating, setCreating] = useState(contacts.length === 0);
  const [form, setForm] = useState(NEW_CUSTOMER);
  const [pending, start] = useTransition();

  const settle = (fn: () => Promise<{ error: string | null }>, ok: string) =>
    start(async () => {
      const r = await fn();
      if (r.error) {
        toast.error(r.error);
        return;
      }
      close();
      router.refresh();
      toast.success(ok);
    });

  function create() {
    const name = form.name.trim();
    if (!name || pending) return;
    settle(() => createProjectContact(projectId, form), `${name} added as the customer.`);
  }

  if (creating) {
    return (
      <div className="space-y-1.5 p-2">
        {CUSTOMER_FIELDS.map((f) => (
          <input
            key={f.key}
            type={f.type}
            value={form[f.key]}
            autoFocus={f.key === "name"}
            placeholder={f.placeholder}
            disabled={pending}
            onChange={(e) => setForm((p) => ({ ...p, [f.key]: e.target.value }))}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                create();
              }
            }}
            className={PANEL_INPUT}
          />
        ))}
        <div className="flex items-center justify-end gap-1.5 pt-0.5">
          {contacts.length > 0 ? (
            <Button onClick={() => setCreating(false)} disabled={pending}>
              Back
            </Button>
          ) : null}
          <Button variant="primary" onClick={create} disabled={pending || !form.name.trim()}>
            {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            Create customer
          </Button>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="max-h-56 overflow-y-auto">
        {contactId ? (
          <button
            onClick={() => settle(() => updateProject(projectId, { contactId: null }), "Customer removed.")}
            disabled={pending}
            className={ITEM}
          >
            <span className="text-faint">None</span>
          </button>
        ) : null}
        {contacts.map((c) => (
          <button
            key={c.id}
            onClick={() => settle(() => updateProject(projectId, { contactId: c.id }), `${c.name} set as the customer.`)}
            disabled={pending}
            className={ITEM}
          >
            <span className="truncate">{c.name}</span>
            {contactId === c.id ? <Check className="h-3.5 w-3.5 shrink-0 text-ink" /> : null}
          </button>
        ))}
      </div>
      <button onClick={() => setCreating(true)} disabled={pending} className={ITEM}>
        <span className="flex items-center gap-1.5">
          <Plus className="h-3.5 w-3.5 shrink-0" />
          Create new customer
        </span>
      </button>
    </>
  );
}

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

      {/* Customer — pick an existing contact or create one inline (WEB-448). Always
          offers an affordance: the row showed a bare "—" on an account with no
          contacts, so a customer could be neither set nor created. */}
      <Row label="Customer">
        <Menu>
          <MenuButton className={TRIGGER} disabled={pending}>
            {customerName ? <span className="truncate">{customerName}</span> : <Add label="Add customer" />}
          </MenuButton>
          {/* portal (WEB-366): the create form is the tallest panel here and the canvas
              is overflow-hidden — un-portalled it would be clipped at the canvas edge. */}
          <MenuItems align="start" width={250} closeOnClick={false} portal>
            <CustomerPanel projectId={projectId} contactId={contactId} contacts={contacts} />
          </MenuItems>
        </Menu>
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
