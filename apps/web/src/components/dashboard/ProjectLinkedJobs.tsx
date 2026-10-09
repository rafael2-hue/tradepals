"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Plus, X, ChevronDown } from "@/lib/icons";
import { Menu, MenuButton, MenuItems } from "./Menu";
import Avatar from "./Avatar";
import { linkJobToProject, unlinkJobFromProject } from "@/app/dashboard/projects/actions";
import { JOB_STATUS_META, type JobStatus } from "@/lib/jobs-types";
import type { ProjectJobLite } from "@/lib/projects";

/**
 * Project detail — the mini jobs table (WEB-426). A real, populated table (Job title +
 * customer subtitle · Status · Scheduled · Value · Assignee) that mirrors the Jobs-tab
 * tokens, plus the add/unlink interactions this section used to lack. Money-blind staff
 * (`canMoney === false`) never see the Value column (it's also 0 server-side, WEB-413).
 * Onyx primary; blue is reserved for the money (Value) figures.
 */

const gbp = (n: number) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 }).format(n);

/** Grey/amber/green status dot + label, derived from the job's effective status (mock style). */
function StatusDot({ status }: { status: JobStatus }) {
  const meta = JOB_STATUS_META[status];
  let dot = "bg-zinc-400";
  let text = "text-muted";
  if (meta.tint.includes("green")) {
    dot = "bg-green-600";
    text = "text-green-600";
  } else if (meta.tint.includes("amber")) {
    dot = "bg-amber-600";
    text = "text-amber-600";
  }
  return (
    <span className={`inline-flex items-center gap-1.5 text-[13px] font-medium ${text}`}>
      <span className={`h-[7px] w-[7px] shrink-0 rounded-full ${dot}`} aria-hidden />
      {meta.label}
    </span>
  );
}

/**
 * "Scheduled" cell — relative like the Jobs tab: "Today 08:00", "Tomorrow 08:00",
 * "Thu 13:00" (this week), an absolute "12 Jun" further out, "—" if unscheduled.
 * Rendered client-side (relative to now) with suppressHydrationWarning on the cell.
 */
function formatScheduled(iso: string | null): string {
  if (!iso) return "—";
  const target = new Date(iso);
  if (Number.isNaN(+target)) return "—";
  const now = new Date();
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const days = Math.round((+startOfDay(target) - +startOfDay(now)) / 86_400_000);
  const time = target.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });
  if (days === 0) return `Today ${time}`;
  if (days === 1) return `Tomorrow ${time}`;
  if (days === -1) return `Yesterday ${time}`;
  if (days >= 2 && days <= 6) return `${target.toLocaleDateString("en-GB", { weekday: "short" })} ${time}`;
  if (days <= -2 && days >= -6) return `${target.toLocaleDateString("en-GB", { weekday: "short" })} ${time}`;
  return target.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export default function ProjectLinkedJobs({
  projectId,
  jobs,
  linkable,
  canMoney,
}: {
  projectId: string;
  jobs: ProjectJobLite[];
  linkable: { id: string; name: string }[];
  canMoney: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();

  const run = (fn: () => Promise<{ error: string | null }>) =>
    start(async () => {
      await fn();
      router.refresh();
    });

  const th = "px-2.5 pb-2 pt-1 text-left text-[11.5px] font-medium text-faint";
  const td = "px-2.5 py-2 text-[13px] text-ink";

  return (
    <section>
      {/* Section header — title + count on the left, "+ Add job" picker on the right. */}
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[11.5px] font-medium text-faint">Jobs in this project · {jobs.length}</span>
        {linkable.length > 0 ? (
          <Menu>
            <MenuButton className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink disabled:opacity-50">
              <Plus className="h-3.5 w-3.5" /> Add job <ChevronDown className="h-3.5 w-3.5" />
            </MenuButton>
            <MenuItems align="end" width={260} className="max-h-64 overflow-y-auto">
              {linkable.map((j) => (
                <button
                  key={j.id}
                  onClick={() => run(() => linkJobToProject(projectId, j.id))}
                  disabled={pending}
                  className="flex w-full px-4 py-2 text-left text-[13px] text-muted hover:bg-canvas hover:text-ink disabled:opacity-50"
                >
                  {j.name}
                </button>
              ))}
            </MenuItems>
          </Menu>
        ) : null}
      </div>

      {jobs.length === 0 ? (
        <p className="text-[13px] text-faint">
          No jobs in this project yet. Use &ldquo;Add job&rdquo; to group existing jobs under it.
        </p>
      ) : (
        <div className="-mx-2.5 overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <th className={`${th} w-[34%]`}>Job</th>
                <th className={`${th} w-[16%]`}>Status</th>
                <th className={`${th} w-[15%]`}>Scheduled</th>
                {canMoney ? <th className={`${th} w-[12%] text-right`}>Value</th> : null}
                <th className={`${th} w-[18%] pl-6`}>Assignee</th>
                <th className={`${th} w-8`} aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {jobs.map((j) => (
                <tr key={j.id} className="group">
                  <td className={`${td} rounded-l-lg group-hover:bg-canvas`}>
                    <Link href={`/dashboard/jobs/${j.id}`} className="block min-w-0">
                      <span className="block truncate font-medium text-ink group-hover:underline">{j.title}</span>
                      {j.customer ? (
                        <span className="mt-0.5 block truncate text-[12px] text-muted">{j.customer}</span>
                      ) : null}
                    </Link>
                  </td>
                  <td className={`${td} group-hover:bg-canvas`}>
                    <StatusDot status={j.status} />
                  </td>
                  <td className={`${td} text-muted group-hover:bg-canvas`} suppressHydrationWarning>
                    {formatScheduled(j.scheduledAt)}
                  </td>
                  {canMoney ? (
                    <td className={`${td} text-right tabular-nums text-brand-500 group-hover:bg-canvas`}>
                      {j.value ? gbp(j.value) : "—"}
                    </td>
                  ) : null}
                  <td className={`${td} pl-6 group-hover:bg-canvas`}>
                    <span className="flex items-center gap-1.5">
                      <Avatar name={j.assignedName} src={j.assignedAvatar} size="xs" />
                      <span className="truncate text-muted">{j.assignedName}</span>
                    </span>
                  </td>
                  <td className={`${td} rounded-r-lg text-right group-hover:bg-canvas`}>
                    <button
                      onClick={() => run(() => unlinkJobFromProject(projectId, j.id))}
                      disabled={pending}
                      className="rounded-full p-1 text-faint opacity-0 transition hover:bg-ink/5 hover:text-red-600 group-hover:opacity-100 disabled:opacity-50 active:bg-ink/10"
                      aria-label={`Unlink ${j.title}`}
                      title="Unlink from project"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
