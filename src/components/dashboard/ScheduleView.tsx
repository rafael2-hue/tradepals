"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "@/lib/icons";
import { JOB_STATUS_META, type JobRow } from "@/lib/jobs-types";

/**
 * Schedule / dispatch week view (WEB-129). A 7-day grid of jobs by their
 * scheduled date (the quote JSONB `scheduled_at`), with prev/next/today nav.
 * Assignment + scheduling are edited from the job record's Properties.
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

export default function ScheduleView({ jobs, todayISO }: { jobs: JobRow[]; todayISO: string }) {
  const [offset, setOffset] = useState(0);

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

  const arrow = "flex h-8 w-8 items-center justify-center rounded-full bg-paper text-muted shadow-button transition-colors hover:text-ink";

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
        {unscheduled > 0 ? (
          <Link href="/dashboard/jobs" className="ml-auto text-[12px] text-muted hover:text-ink">
            {unscheduled} unscheduled
          </Link>
        ) : null}
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-2 gap-3 overflow-y-auto pb-1 sm:grid-cols-4 lg:grid-cols-7">
        {days.map((d, i) => {
          const iso = isoOf(d);
          const isToday = iso === todayISO;
          const dayJobs = scheduled.filter((j) => j.scheduledAt === iso);
          return (
            <div key={iso} className="flex min-h-[120px] flex-col overflow-hidden rounded-2xl border border-line bg-paper">
              <div className="px-3 py-2">
                <p className="text-[11px] font-medium text-faint">{WEEKDAYS[i]}</p>
                <p className={`text-[15px] font-semibold ${isToday ? "text-brand-600" : "text-ink"}`}>{d.getUTCDate()}</p>
              </div>
              <div className="flex flex-1 flex-col gap-1.5 px-2 pb-2">
                {dayJobs.map((j) => {
                  const chip = JOB_STATUS_META[j.status];
                  return (
                    <Link
                      key={j.id}
                      href={`/dashboard/jobs/${j.id}`}
                      className="rounded-lg border border-line bg-paper p-2 transition-colors hover:border-ink/20"
                    >
                      <p className="truncate text-[12px] font-medium text-ink">{j.customer}</p>
                      <div className="mt-1 flex items-center gap-1">
                        <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${chip.tone}`}>{chip.label}</span>
                      </div>
                      <p className="mt-1 truncate text-[11px] text-faint">{j.assignedName}</p>
                    </Link>
                  );
                })}
                {dayJobs.length === 0 ? <p className="px-1 py-3 text-center text-[12px] text-faint">—</p> : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
