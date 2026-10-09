"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Plus } from "@/lib/icons";
import { Menu, MenuButton, MenuItems, useMenuClose } from "./Menu";
import Avatar from "./Avatar";
import AmountInput from "./AmountInput";
import Button from "./Button";
import CustomerCreateForm from "./CustomerCreateForm";
import { toast } from "@/lib/toast";
import {
  reassignJob,
  updateJobMeta,
  setJobContact,
  createJobContact,
  setJobStatus,
} from "@/app/dashboard/jobs/actions";
import { linkJobToProject, unlinkJobFromProject } from "@/app/dashboard/projects/actions";
import { JOB_STATUS_META, pickableStatuses, type JobStatus, type StaffLite } from "@/lib/jobs-types";
import { StatusBadge, PriorityBadge, LabelChip, type PriorityLevel } from "./StatusBadge";
import RepeatControl from "./RepeatControl";

/**
 * Editable record Properties (WEB-115 / WEB-127). Linear-style inline edit: every
 * field is hover + click to pick; empty fields show an "＋ Add X" control; the
 * value/control is left-aligned next to its label. Assignee → assign_job RPC;
 * Status → existing forward transitions; Priority / Target date / Labels → the job
 * quote JSONB (updateJobMeta, no schema change).
 *
 * WEB-446 — `columns` lays the rows out across the full canvas width now that the
 * properties live in the Job's Overview tab rather than a 360px right rail. Every
 * field stays inline-editable exactly as it was (WEB-210/212); only the flow changes.
 */
const PRIORITIES = ["Urgent", "High", "Medium", "Low"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const TRIGGER =
  "flex max-w-full items-center gap-1.5 rounded-md px-1.5 py-0.5 text-[13px] text-ink transition-colors hover:bg-canvas data-[open]:bg-canvas disabled:opacity-50";
const ITEM = "flex w-full items-center justify-between gap-2 px-4 py-2 text-[13px] text-muted hover:bg-canvas hover:text-ink";

function fmtDate(d: string): string {
  const [y, m, day] = d.slice(0, 10).split("-");
  if (!y || !m || !day) return d;
  const base = `${Number(day)} ${MONTHS[Number(m) - 1] ?? ""} ${y}`;
  const t = d.length > 10 && d[10] === "T" ? d.slice(11, 16) : "";
  return t ? `${base}, ${t}` : base;
}

const DURATIONS = [30, 60, 90, 120, 180, 240, 480];
function fmtDuration(m: number): string {
  if (m < 60) return `${m} min`;
  const h = m / 60;
  return `${Number.isInteger(h) ? h : h.toFixed(1)} hr`;
}

const toLevel = (p: string | null): PriorityLevel => {
  const v = (p ?? "").toLowerCase();
  return v === "urgent" || v === "high" || v === "medium" || v === "low" ? v : "none";
};

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-[30px] items-center gap-2">
      <dt className="w-24 shrink-0 text-[13px] text-faint">{label}</dt>
      <dd className="min-w-0 flex-1 text-left">{children}</dd>
    </div>
  );
}

/** Single column (the 360px rail's flow) vs. the Overview tab's 3-up grid (WEB-446). */
const LAYOUT = {
  stacked: "space-y-1",
  columns: "grid grid-cols-1 gap-x-12 gap-y-0.5 sm:grid-cols-2 xl:grid-cols-3",
} as const;

function Add({ label }: { label: string }) {
  return (
    <span className="flex items-center gap-1.5 text-faint">
      <Plus className="h-3.5 w-3.5 shrink-0" />
      {label}
    </span>
  );
}

/**
 * Customer picker + inline create (WEB-447). The redesign (WEB-446) dropped the right
 * rail that held the editable customer block (WEB-210/212), leaving this row a picker of
 * *existing* contacts — and on an account with none, a blank span with no affordance at
 * all, so a customer could be neither created nor set. The panel restores creation
 * (name · phone · email · address) without a parallel path: `createJobContact` writes the
 * contact through the Customers CRM's own `createContact`, then links it with the same
 * `setJobContact` the picker uses.
 *
 * It lives in the row's own popover — the pattern every other field here already uses
 * (Target date / Duration / Labels) — so Properties stays single-column (no rail).
 * A panel holding inputs must set `closeOnClick={false}` (a click on an input would
 * otherwise dismiss it), hence `useMenuClose` to still close on pick/create.
 */
function CustomerPanel({ jobId, contacts }: { jobId: string; contacts: { id: string; name: string }[] }) {
  const router = useRouter();
  const close = useMenuClose();
  // Nothing to pick on a fresh account → open straight into the create form.
  const [creating, setCreating] = useState(contacts.length === 0);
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

  if (creating) {
    return (
      <CustomerCreateForm
        pending={pending}
        showBack={contacts.length > 0}
        onBack={() => setCreating(false)}
        onSubmit={(form, coords) =>
          settle(() => createJobContact(jobId, form, coords), `${form.name} added as the customer.`)
        }
      />
    );
  }

  return (
    <>
      <div className="max-h-56 overflow-y-auto">
        {contacts.map((c) => (
          <button
            key={c.id}
            onClick={() => settle(() => setJobContact(jobId, c.id, c.name), `${c.name} set as the customer.`)}
            disabled={pending}
            className={ITEM}
          >
            <span className="truncate">{c.name}</span>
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

export default function JobProperties({
  jobId,
  staff,
  assignedTo,
  assigneeName,
  assigneeAvatar,
  status,
  canViewMoney,
  customer,
  contacts,
  projectId,
  projectName,
  projects,
  priority,
  targetDate,
  scheduledAt,
  estimatedDuration,
  labels: initialLabels,
  layout = "stacked",
}: {
  jobId: string;
  staff: StaffLite[];
  assignedTo: string | null;
  assigneeName: string;
  assigneeAvatar: string | null;
  status: JobStatus;
  canViewMoney: boolean;
  customer: string;
  contacts: { id: string; name: string }[];
  projectId: string | null;
  projectName: string | null;
  projects: { id: string; name: string }[];
  priority: string | null;
  targetDate: string | null;
  scheduledAt: string | null;
  estimatedDuration: number;
  labels: string[];
  layout?: keyof typeof LAYOUT;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [labels, setLabels] = useState<string[]>(initialLabels);
  const [draft, setDraft] = useState("");
  // Optional details show once they have a value, or all of them under More details.
  const [allDetails, setAllDetails] = useState(false);
  const show = (has: boolean) => allDetails || has;

  // Optimistic assignee (WEB-271) — reflect the pick instantly, then sync from the
  // server props after refresh/realtime (keep our name if the server can't resolve it).
  const [assignee, setAssignee] = useState<{ id: string | null; name: string; avatarUrl: string | null }>({
    id: assignedTo,
    name: assigneeName,
    avatarUrl: assigneeAvatar,
  });
  useEffect(() => {
    setAssignee((prev) =>
      assignedTo && assigneeName === "Unassigned" && prev.id === assignedTo
        ? prev
        : { id: assignedTo, name: assigneeName, avatarUrl: assigneeAvatar },
    );
  }, [assignedTo, assigneeName, assigneeAvatar]);
  function assign(s: StaffLite) {
    setAssignee({ id: s.id, name: s.isSelf ? `${s.name} (you)` : s.name, avatarUrl: s.avatarUrl ?? null });
    run(() => reassignJob(jobId, s.id));
  }

  const run = (fn: () => Promise<{ error: string | null }>) =>
    start(async () => {
      const r = await fn();
      // WEB-447 — a rejected write used to fail silently (the row just snapped back);
      // report it on the one notification surface (rule #18). Refresh either way, so a
      // failed optimistic pick reverts to the server's truth.
      if (r.error) toast.error(r.error);
      router.refresh();
    });

  const setMeta = (patch: {
    priority?: string | null;
    targetDate?: string | null;
    scheduledAt?: string | null;
    labels?: string[];
    estimatedDuration?: number;
  }) =>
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

  return (
    <dl className={LAYOUT[layout]}>
      {/* Simplicity first (founder, 9 Oct 2026): the four details every job needs are
          always here; the rest show once they have a value, or under More details. */}
      {/* Status — settable work stage (WEB-188) */}
      <Row label="Status">
        <Menu>
          <MenuButton
            disabled={pending}
            className="rounded-md p-0.5 transition-colors hover:bg-canvas data-[open]:bg-canvas disabled:cursor-default"
          >
            <StatusBadge {...JOB_STATUS_META[status]} size="sm" />
          </MenuButton>
          <MenuItems align="start" width={190} className="max-h-72 overflow-y-auto">
            {pickableStatuses(canViewMoney).map((s) => (
              <button key={s} onClick={() => run(() => setJobStatus(jobId, s))} className={ITEM}>
                <StatusBadge {...JOB_STATUS_META[s]} size="sm" />
                {status === s ? <Check className="h-3.5 w-3.5 text-ink" /> : null}
              </button>
            ))}
          </MenuItems>
        </Menu>
      </Row>

      {/* Customer — pick an existing contact or create one inline (WEB-447). Always
          offers an affordance: the row read "" on an account with no contacts. */}
      <Row label="Customer">
        <Menu>
          <MenuButton className={TRIGGER} disabled={pending}>
            {customer.trim() ? <span className="truncate">{customer}</span> : <Add label="Add customer" />}
          </MenuButton>
          {/* portal (WEB-366): the create form is the tallest panel here and the canvas
              is overflow-hidden — un-portalled it would be clipped at the canvas edge,
              putting "Create customer" out of reach. */}
          <MenuItems align="start" width={250} closeOnClick={false} portal>
            <CustomerPanel jobId={jobId} contacts={contacts} />
          </MenuItems>
        </Menu>
      </Row>

      {/* Scheduled — date + time (WEB-200) */}
      <Row label="Scheduled">
        <Menu>
          <MenuButton className={TRIGGER} disabled={pending}>
            {scheduledAt ? <span>{fmtDate(scheduledAt)}</span> : <Add label="Add date" />}
          </MenuButton>
          <MenuItems align="start" width={240} closeOnClick={false} className="p-2">
            <input
              type="datetime-local"
              defaultValue={scheduledAt ? (scheduledAt.length > 10 ? scheduledAt.slice(0, 16) : `${scheduledAt}T09:00`) : ""}
              onChange={(e) => setMeta({ scheduledAt: e.target.value || null })}
              className="w-full rounded-lg border border-line bg-canvas px-2.5 py-2 text-[13px] text-ink outline-none focus:border-ink/40"
            />
            {scheduledAt ? (
              <button
                onClick={() => setMeta({ scheduledAt: null })}
                className="mt-1 w-full rounded-lg px-2.5 py-1.5 text-left text-[13px] text-muted hover:bg-canvas hover:text-ink"
              >
                Clear date
              </button>
            ) : null}
          </MenuItems>
        </Menu>
      </Row>

      {show(Boolean(scheduledAt)) ? (
        <>
        {/* Duration (WEB-203) — minutes; also resizable on the Schedule calendar */}
        <Row label="Duration">
          <Menu>
            <MenuButton className={TRIGGER} disabled={pending}>
              {fmtDuration(estimatedDuration)}
            </MenuButton>
            <MenuItems align="start" width={180} closeOnClick={false} className="p-2">
              <AmountInput
                decimals={0}
                min={15}
                value={estimatedDuration}
                onChange={(v) => setMeta({ estimatedDuration: v })}
                className="mb-1.5 w-full rounded-lg border border-line bg-canvas px-2.5 py-2 text-[13px] text-ink outline-none focus:border-ink/40"
              />
              {DURATIONS.map((d) => (
                <button key={d} onClick={() => setMeta({ estimatedDuration: d })} className={ITEM}>
                  {fmtDuration(d)}
                  {estimatedDuration === d ? <Check className="h-3.5 w-3.5 text-ink" /> : null}
                </button>
              ))}
            </MenuItems>
          </Menu>
        </Row>
        </>
      ) : null}

      {/* Assignee */}
      <Row label="Assignee">
        {staff.length > 0 ? (
          <Menu>
            <MenuButton className={TRIGGER} disabled={pending}>
              {assignee.id ? (
                <span className="flex items-center gap-1.5">
                  <Avatar name={assignee.name} src={assignee.avatarUrl} size="xs" />
                  {assignee.name}
                </span>
              ) : (
                <Add label="Add assignee" />
              )}
            </MenuButton>
            <MenuItems align="start" width={220}>
              {staff.map((s) => (
                <button key={s.id} onClick={() => assign(s)} className={ITEM}>
                  <span className="flex items-center gap-2">
                    <Avatar name={s.name} src={s.avatarUrl} size="xs" />
                    {s.isSelf ? `${s.name} (you)` : s.name}
                  </span>
                  {assignee.id === s.id ? <Check className="h-3.5 w-3.5 text-ink" /> : null}
                </button>
              ))}
            </MenuItems>
          </Menu>
        ) : (
          <span className="flex items-center gap-1.5 px-1.5 text-[13px] text-ink">
            <Avatar name={assignee.name} src={assignee.avatarUrl} size="xs" />
            {assignee.name}
          </span>
        )}
      </Row>

      {show(toLevel(priority) !== "none") ? (
        <>
        {/* Priority */}
        <Row label="Priority">
          <Menu>
            <MenuButton className={TRIGGER} disabled={pending}>
              <PriorityBadge level={toLevel(priority)} size="sm" />
            </MenuButton>
            <MenuItems align="start" width={170}>
              {PRIORITIES.map((p) => (
                <button key={p} onClick={() => setMeta({ priority: p })} className={ITEM}>
                  <PriorityBadge level={toLevel(p)} size="sm" />
                  {priority === p ? <Check className="h-3.5 w-3.5 text-ink" /> : null}
                </button>
              ))}
              <button onClick={() => setMeta({ priority: null })} className={ITEM}>
                <PriorityBadge level="none" size="sm" />
                {!priority ? <Check className="h-3.5 w-3.5 text-ink" /> : null}
              </button>
            </MenuItems>
          </Menu>
        </Row>
        </>
      ) : null}

      {show(Boolean(targetDate)) ? (
        <>
        {/* Target date */}
        <Row label="Target date">
          <Menu>
            <MenuButton className={TRIGGER} disabled={pending}>
              {targetDate ? <span>{fmtDate(targetDate)}</span> : <Add label="Add date" />}
            </MenuButton>
            <MenuItems align="start" width={230} closeOnClick={false} className="p-2">
              <input
                type="date"
                defaultValue={targetDate ?? ""}
                onChange={(e) => setMeta({ targetDate: e.target.value || null })}
                className="w-full rounded-lg border border-line bg-canvas px-2.5 py-2 text-[13px] text-ink outline-none focus:border-ink/40"
              />
              {targetDate ? (
                <button
                  onClick={() => setMeta({ targetDate: null })}
                  className="mt-1 w-full rounded-lg px-2.5 py-1.5 text-left text-[13px] text-muted hover:bg-canvas hover:text-ink"
                >
                  Clear date
                </button>
              ) : null}
            </MenuItems>
          </Menu>
        </Row>
        </>
      ) : null}

      {show(false) ? (
        <>
        {/* Repeat (WEB-208) — self-contained RRULE control; anchor = the Scheduled date. */}
        <Row label="Repeat">
          <RepeatControl entity="job" id={jobId} />
        </Row>
        </>
      ) : null}

      {show(Boolean(projectName)) ? (
        <>
        {/* Project (WEB-222, restored as a property row by WEB-447) — pick an existing
            project or unlink; jobs.project_id via the projects link/unlink actions. */}
        <Row label="Project">
          <Menu>
            <MenuButton className={TRIGGER} disabled={pending}>
              {projectName ? <span className="truncate">{projectName}</span> : <Add label="Add project" />}
            </MenuButton>
            {/* portal (WEB-366) — caps to the viewport + scrolls internally, so a long
                project list is never clipped by the overflow-hidden canvas. */}
            <MenuItems align="start" width={240} portal>
              {projects.length === 0 ? (
                <p className="px-4 py-2 text-[13px] text-faint">No projects yet</p>
              ) : (
                projects.map((p) => (
                  <button key={p.id} onClick={() => run(() => linkJobToProject(p.id, jobId))} className={ITEM}>
                    <span className="truncate">{p.name}</span>
                    {projectId === p.id ? <Check className="h-3.5 w-3.5 shrink-0 text-ink" /> : null}
                  </button>
                ))
              )}
              {projectId ? (
                <button onClick={() => run(() => unlinkJobFromProject(projectId, jobId))} className={ITEM}>
                  Remove from project
                </button>
              ) : null}
            </MenuItems>
          </Menu>
        </Row>
        </>
      ) : null}

      {show(labels.length > 0) ? (
        <>
        {/* Labels */}
        <Row label="Labels">
          <Menu>
            <MenuButton className={TRIGGER} disabled={pending}>
              {labels.length > 0 ? (
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  {labels.map((l) => (
                    <LabelChip key={l} name={l} size="sm" />
                  ))}
                </span>
              ) : (
                <Add label="Add label" />
              )}
            </MenuButton>
            <MenuItems align="start" width={240} closeOnClick={false} className="p-2">
              {labels.length > 0 ? (
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {labels.map((l) => (
                    <button
                      key={l}
                      onClick={() => removeLabel(l)}
                      className="flex items-center gap-1.5 rounded-md border border-line px-2 py-0.5 text-[12px] text-muted hover:text-ink"
                      title="Remove"
                    >
                      <LabelChip name={l} size="sm" /> ✕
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
                className="w-full rounded-lg border border-line bg-canvas px-2.5 py-2 text-[13px] text-ink outline-none focus:border-ink/40"
              />
            </MenuItems>
          </Menu>
        </Row>
        </>
      ) : null}

      <div className="col-span-full pt-1">
        <button
          type="button"
          onClick={() => setAllDetails((v) => !v)}
          className="-ml-1.5 inline-flex items-center gap-1.5 rounded-full px-1.5 py-1 text-[13px] text-faint transition-colors hover:bg-ink/5 hover:text-ink"
        >
          {allDetails ? (
            "Fewer details"
          ) : (
            <>
              <Plus className="h-3.5 w-3.5" /> More details
            </>
          )}
        </button>
      </div>
    </dl>
  );
}
