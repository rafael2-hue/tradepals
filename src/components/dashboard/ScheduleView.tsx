"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Calendar } from "@/lib/icons";
import { JOB_STATUS_META, type JobRow } from "@/lib/jobs-types";
import { StatusBadge } from "./StatusBadge";
import Avatar from "./Avatar";

/**
 * Schedule calendar (WEB-199). Jobs are plotted by their scheduled date (the quote
 * JSONB `scheduled_at`, surfaced as `JobRow.scheduledAt`) across day / week / month
 * views; each event shows the job's status (WEB-188) + assignee, and clicks open the
 * editable job. Unscheduled jobs sit in a side rail, ready to be dated. Dates are
 * handled in UTC (date-only) so a job lands on the same day regardless of timezone.
 * Drag-to-schedule + dispatch land in WEB-200.
 */

type View = "day" | "week" | "month";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const WEEKDAYS_FULL = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_FULL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function parseISO(s: string): Date {
  const [y, m, d] = s.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}
function isoOf(d: Date): string {
  return d.toISOString().slice(0, 10);
}
function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setUTCDate(x.getUTCDate() + n);
  return x;
}
function addMonths(d: Date, n: number): Date {
  const x = new Date(d);
  x.setUTCMonth(x.getUTCMonth() + n);
  return x;
}
/** Monday-based start of the week. */
function startOfWeek(d: Date): Date {
  return addDays(d, -((d.getUTCDay() + 6) % 7));
}

function JobCard({ j }: { j: JobRow }) {
  return (
    <Link
      href={`/dashboard/jobs/${j.id}`}
      className="block rounded-lg border border-line bg-paper p-2.5 transition-colors hover:border-ink/20"
    >
      <p className="truncate text-[12px] font-medium text-ink">{j.customer}</p>
      <div className="mt-2 flex items-center justify-between gap-2">
        <StatusBadge {...JOB_STATUS_META[j.status]} size="sm" />
        <Avatar name={j.assignedName} size="xs" />
      </div>
    </Link>
  );
}

/** Compact one-line event for the dense month grid. */
function MonthChip({ j }: { j: JobRow }) {
  const { icon: Icon, tint } = JOB_STATUS_META[j.status];
  return (
    <Link
      href={`/dashboard/jobs/${j.id}`}
      className="flex items-center gap-1.5 rounded-md border border-line bg-paper px-1.5 py-1 transition-colors hover:border-ink/20"
    >
      <Icon className={`h-3 w-3 shrink-0 ${tint}`} />
      <span className="truncate text-[11px] text-ink">{j.customer}</span>
    </Link>
  );
}

function DayColumn({ day, jobs, todayISO, full }: { day: Date; jobs: JobRow[]; todayISO: string; full?: boolean }) {
  const iso = isoOf(day);
  const isToday = iso === todayISO;
  const wd = (day.getUTCDay() + 6) % 7;
  return (
    <div className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-canvas/50">
      <div className="flex items-center gap-2 border-b border-line px-3 py-2">
        <p className="text-[11px] font-medium text-faint">{full ? WEEKDAYS_FULL[wd] : WEEKDAYS[wd]}</p>
        {isToday ? (
          <span className="ml-auto flex h-6 w-6 items-center justify-center rounded-full bg-ink text-[12px] font-semibold text-white">
            {day.getUTCDate()}
          </span>
        ) : (
          <span className="ml-auto text-[15px] font-semibold text-ink">{day.getUTCDate()}</span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 overflow-y-auto p-2">
        {jobs.map((j) => (
          <JobCard key={j.id} j={j} />
        ))}
        {jobs.length === 0 ? <p className="px-1 py-3 text-center text-[12px] text-faint">—</p> : null}
      </div>
    </div>
  );
}

export default function ScheduleView({ jobs, todayISO }: { jobs: JobRow[]; todayISO: string }) {
  const [view, setView] = useState<View>("week");
  const [anchorISO, setAnchorISO] = useState(todayISO);
  const anchor = parseISO(anchorISO);

  // Index scheduled jobs by day; collect the unscheduled ones for the rail.
  const { byDay, unscheduled } = useMemo(() => {
    const m = new Map<string, JobRow[]>();
    const none: JobRow[] = [];
    for (const j of jobs) {
      if (!j.scheduledAt) {
        none.push(j);
        continue;
      }
      const k = j.scheduledAt.slice(0, 10);
      const arr = m.get(k);
      if (arr) arr.push(j);
      else m.set(k, [j]);
    }
    return { byDay: m, unscheduled: none };
  }, [jobs]);
  const jobsOn = (d: Date) => byDay.get(isoOf(d)) ?? [];

  function step(dir: -1 | 1) {
    const next = view === "month" ? addMonths(anchor, dir) : addDays(anchor, dir * (view === "week" ? 7 : 1));
    setAnchorISO(isoOf(next));
  }

  // Visible range + title per view.
  const weekStart = startOfWeek(anchor);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const title =
    view === "day"
      ? `${WEEKDAYS_FULL[(anchor.getUTCDay() + 6) % 7]} ${anchor.getUTCDate()} ${MONTHS[anchor.getUTCMonth()]} ${anchor.getUTCFullYear()}`
      : view === "week"
        ? `${weekDays[0].getUTCDate()} ${MONTHS[weekDays[0].getUTCMonth()]} – ${weekDays[6].getUTCDate()} ${MONTHS[weekDays[6].getUTCMonth()]} ${weekDays[6].getUTCFullYear()}`
        : `${MONTHS_FULL[anchor.getUTCMonth()]} ${anchor.getUTCFullYear()}`;

  const arrow =
    "flex h-7 w-7 items-center justify-center rounded-full bg-paper text-muted shadow-button transition-colors hover:text-ink";
  const segBtn = (active: boolean) =>
    `rounded-full px-3 py-1 text-[12px] font-medium capitalize transition-colors ${active ? "bg-paper text-ink shadow-button" : "text-muted hover:text-ink"}`;

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Calendar toolbar */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button onClick={() => step(-1)} className={arrow} aria-label="Previous">
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button onClick={() => step(1)} className={arrow} aria-label="Next">
          <ChevronRight className="h-4 w-4" />
        </button>
        <button
          onClick={() => setAnchorISO(todayISO)}
          className="rounded-full border border-line bg-paper px-3 py-1.5 text-[13px] font-medium text-ink hover:bg-canvas"
        >
          Today
        </button>
        <span className="ml-1 text-[13px] font-medium text-ink">{title}</span>

        <div className="ml-auto inline-flex rounded-full border border-line bg-canvas p-0.5">
          {(["day", "week", "month"] as View[]).map((v) => (
            <button key={v} onClick={() => setView(v)} className={segBtn(view === v)}>
              {v}
            </button>
          ))}
        </div>
      </div>

      <div className="flex min-h-0 flex-1 gap-3">
        {/* Calendar surface */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {view === "month" ? (
            <MonthGrid anchor={anchor} todayISO={todayISO} jobsOn={jobsOn} />
          ) : view === "week" ? (
            <div className="grid min-h-0 flex-1 grid-cols-2 gap-3 overflow-y-auto sm:grid-cols-4 lg:grid-cols-7">
              {weekDays.map((d) => (
                <DayColumn key={isoOf(d)} day={d} todayISO={todayISO} jobs={jobsOn(d)} />
              ))}
            </div>
          ) : (
            <div className="min-h-0 flex-1">
              <DayColumn day={anchor} todayISO={todayISO} jobs={jobsOn(anchor)} full />
            </div>
          )}
        </div>

        {/* Unscheduled rail — jobs with no date, ready to be scheduled (WEB-200 adds drag). */}
        <aside className="hidden w-64 shrink-0 flex-col overflow-hidden rounded-2xl border border-line bg-canvas/50 lg:flex">
          <div className="flex items-center gap-2 border-b border-line px-3 py-2.5">
            <Calendar className="h-4 w-4 text-muted" />
            <p className="text-[13px] font-medium text-ink">Unscheduled</p>
            <span className="ml-auto text-[12px] text-faint">{unscheduled.length}</span>
          </div>
          <div className="flex flex-1 flex-col gap-1.5 overflow-y-auto p-2">
            {unscheduled.length === 0 ? (
              <p className="px-1 py-6 text-center text-[12px] text-faint">Everything&apos;s scheduled.</p>
            ) : (
              <>
                <p className="px-1 pb-1 text-[11px] text-faint">Open a job to set its date.</p>
                {unscheduled.map((j) => (
                  <JobCard key={j.id} j={j} />
                ))}
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

function MonthGrid({
  anchor,
  todayISO,
  jobsOn,
}: {
  anchor: Date;
  todayISO: string;
  jobsOn: (d: Date) => JobRow[];
}) {
  const month = anchor.getUTCMonth();
  const first = new Date(Date.UTC(anchor.getUTCFullYear(), month, 1));
  const gridStart = startOfWeek(first);
  const cells = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-line">
      <div className="grid grid-cols-7 border-b border-line bg-canvas/50">
        {WEEKDAYS.map((w) => (
          <div key={w} className="px-2 py-1.5 text-center text-[11px] font-medium text-faint">
            {w}
          </div>
        ))}
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-7 grid-rows-6">
        {cells.map((d) => {
          const iso = isoOf(d);
          const inMonth = d.getUTCMonth() === month;
          const isToday = iso === todayISO;
          const dayJobs = jobsOn(d);
          return (
            <div
              key={iso}
              className={`flex min-h-0 min-w-0 flex-col gap-1 overflow-hidden border-b border-r border-line p-1.5 ${
                inMonth ? "" : "bg-canvas/40"
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-medium ${
                    isToday ? "bg-ink text-white" : inMonth ? "text-ink" : "text-faint"
                  }`}
                >
                  {d.getUTCDate()}
                </span>
              </div>
              <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-hidden">
                {dayJobs.slice(0, 3).map((j) => (
                  <MonthChip key={j.id} j={j} />
                ))}
                {dayJobs.length > 3 ? (
                  <span className="px-1 text-[10px] text-faint">+{dayJobs.length - 3} more</span>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
