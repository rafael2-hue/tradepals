"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "@/lib/icons";
import { JOB_STATUS_META, type JobRow } from "@/lib/jobs-types";

/**
 * Schedule / dispatch view (WEB-129 / WEB-146). Defaults to a roomy GRID of day
 * squares (each fits a full job card — customer name · status · assignee avatar),
 * with the compact week strip available as a toggle. Jobs are placed by their
 * scheduled date (quote JSONB `scheduled_at`).
 */
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function parseISO(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}
function isoOf(d: Date): string {
  return d.toISOString().slice(0, 10);
}
function initials(name: string): string {
  const p = name.trim().split(/\s+/);
  return ((p[0]?.[0] ?? "") + (p[1]?.[0] ?? "")).toUpperCase();
}

function Avatar({ name }: { name: string }) {
  if (!name || name === "—" || /unassigned/i.test(name)) {
    return <span className="h-5 w-5 shrink-0 rounded-full border border-dashed border-line" title="Unassigned" />;
  }
  return (
    <span
      title={name}
      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-line text-[9px] font-semibold text-muted"
    >
      {initials(name)}
    </span>
  );
}

function JobCard({ j }: { j: JobRow }) {
  const chip = JOB_STATUS_META[j.status];
  return (
    <Link
      href={`/dashboard/jobs/${j.id}`}
      className="rounded-lg border border-line bg-paper p-2.5 transition-colors hover:border-ink/20"
    >
      <p className="truncate text-[12px] font-medium text-ink">{j.customer}</p>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${chip.tone}`}>{chip.label}</span>
        <Avatar name={j.assignedName} />
      </div>
    </Link>
  );
}

function DayCell({
  d,
  weekday,
  todayISO,
  jobs,
  minH,
}: {
  d: Date;
  weekday: string;
  todayISO: string;
  jobs: JobRow[];
  minH: string;
}) {
  const isToday = isoOf(d) === todayISO;
  return (
    <div className={`flex ${minH} flex-col overflow-hidden rounded-2xl border border-line bg-paper`}>
      <div className="flex items-center gap-2 px-3 py-2">
        <p className="text-[11px] font-medium uppercase tracking-wide text-faint">{weekday}</p>
        {isToday ? (
          <span className="ml-auto flex h-6 w-6 items-center justify-center rounded-full bg-ink text-[12px] font-semibold text-white">
            {d.getUTCDate()}
          </span>
        ) : (
          <span className="ml-auto text-[15px] font-semibold text-ink">{d.getUTCDate()}</span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 px-2 pb-2">
        {jobs.map((j) => (
          <JobCard key={j.id} j={j} />
        ))}
        {jobs.length === 0 ? <p className="px-1 py-3 text-center text-[12px] text-faint">—</p> : null}
      </div>
    </div>
  );
}

export default function ScheduleView({ jobs, todayISO }: { jobs: JobRow[]; todayISO: string }) {
  const [offset, setOffset] = useState(0);
  const [view, setView] = useState<"grid" | "week">("grid");

  const base = parseISO(todayISO);
  base.setUTCDate(base.getUTCDate() + offset * 7);
  const monday = new Date(base);
  monday.setUTCDate(base.getUTCDate() - ((base.getUTCDay() + 6) % 7));
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setUTCDate(monday.getUTCDate() + i);
    return d;
  });

  const scheduled = jobs.filter((j) => j.scheduledAt);
  const unscheduled = jobs.length - scheduled.length;
  const end = days[6];
  const rangeLabel = `${monday.getUTCDate()} ${MONTHS[monday.getUTCMonth()]} – ${end.getUTCDate()} ${MONTHS[end.getUTCMonth()]} ${end.getUTCFullYear()}`;

  const arrow = "flex h-7 w-7 items-center justify-center rounded-full bg-paper text-muted shadow-button transition-colors hover:text-ink";
  const segBtn = (active: boolean) =>
    `rounded-full px-3 py-1 text-[12px] font-medium transition-colors ${active ? "bg-paper text-ink shadow-button" : "text-muted hover:text-ink"}`;

  const gridCls = view === "grid" ? "sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4" : "sm:grid-cols-4 lg:grid-cols-7";
  const minH = view === "grid" ? "min-h-[150px]" : "min-h-[120px]";

  return (
    <div className="flex h-full flex-col">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button onClick={() => setOffset((o) => o - 1)} className={arrow} aria-label="Previous week">
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button onClick={() => setOffset((o) => o + 1)} className={arrow} aria-label="Next week">
          <ChevronRight className="h-4 w-4" />
        </button>
        <button
          onClick={() => setOffset(0)}
          className="rounded-full border border-line bg-paper px-3 py-1.5 text-[13px] font-medium text-ink hover:bg-canvas"
        >
          Today
        </button>
        <span className="text-[13px] font-medium text-ink">{rangeLabel}</span>

        <div className="ml-auto flex items-center gap-3">
          {unscheduled > 0 ? (
            <Link href="/dashboard/jobs" className="text-[12px] text-muted hover:text-ink">
              {unscheduled} unscheduled
            </Link>
          ) : null}
          {/* View toggle — grid (roomy) is the default (WEB-146). */}
          <div className="inline-flex rounded-full border border-line bg-canvas p-0.5">
            <button onClick={() => setView("grid")} className={segBtn(view === "grid")}>
              Grid
            </button>
            <button onClick={() => setView("week")} className={segBtn(view === "week")}>
              Week
            </button>
          </div>
        </div>
      </div>

      <div className={`grid min-h-0 flex-1 grid-cols-2 gap-3 overflow-y-auto pb-1 ${gridCls}`}>
        {days.map((d, i) => (
          <DayCell
            key={isoOf(d)}
            d={d}
            weekday={WEEKDAYS[i]}
            todayISO={todayISO}
            minH={minH}
            jobs={scheduled.filter((j) => j.scheduledAt === isoOf(d))}
          />
        ))}
      </div>
    </div>
  );
}
