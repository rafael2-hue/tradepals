"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Calendar, Check, Loader2 } from "@/lib/icons";
import { JOB_STATUS_META, type JobRow, type StaffLite } from "@/lib/jobs-types";
import { StatusBadge } from "./StatusBadge";
import { Menu, MenuButton, MenuItems } from "./Menu";
import Avatar from "./Avatar";
import { updateJobMeta, reassignJob } from "@/app/dashboard/jobs/actions";

/**
 * Schedule calendar (WEB-199) + drag-to-schedule & dispatch (WEB-200). Jobs plot by
 * their scheduled date (quote JSONB `scheduled_at` → `JobRow.scheduledAt`) across day /
 * week / month. Drag a job onto a day to (re)schedule it (`updateJobMeta` → scheduled_at);
 * drag to the rail to unschedule; assign from the card's avatar menu (`reassignJob`).
 * Admin-only surface, so everyone here can dispatch. Dates are UTC date-only.
 */

type View = "day" | "week" | "month";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const WEEKDAYS_FULL = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_FULL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const PICK_ITEM = "flex w-full items-center justify-between gap-2 px-4 py-2 text-[13px] text-muted hover:bg-canvas hover:text-ink";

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
function startOfWeek(d: Date): Date {
  return addDays(d, -((d.getUTCDay() + 6) % 7));
}

/** Shared handlers + state passed down to the cards/cells. */
type Sched = {
  staff: StaffLite[];
  dragId: string | null;
  setDragId: (id: string | null) => void;
  dropOn: (iso: string | null) => void; // (re)schedule the dragged job; null = unschedule
  dispatch: (jobId: string, staffId: string) => void;
};

function AssignMenu({ j, s }: { j: JobRow; s: Sched }) {
  if (s.staff.length === 0) return <Avatar name={j.assignedName} size="xs" />;
  return (
    <div onClick={(e) => e.stopPropagation()}>
      <Menu>
        <MenuButton title="Assign" className="rounded-full p-0.5 transition-colors hover:bg-canvas data-[open]:bg-canvas">
          <Avatar name={j.assignedName} size="xs" />
        </MenuButton>
        <MenuItems align="end" width={210} className="max-h-64 overflow-y-auto">
          {s.staff.map((m) => (
            <button key={m.id} onClick={() => s.dispatch(j.id, m.id)} className={PICK_ITEM}>
              <span className="flex items-center gap-2">
                <Avatar name={m.name} size="xs" />
                {m.isSelf ? `${m.name} (you)` : m.name}
              </span>
              {j.assignedTo === m.id ? <Check className="h-3.5 w-3.5 text-ink" /> : null}
            </button>
          ))}
        </MenuItems>
      </Menu>
    </div>
  );
}

function JobCard({ j, s }: { j: JobRow; s: Sched }) {
  const router = useRouter();
  return (
    <div
      draggable
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        s.setDragId(j.id);
      }}
      onDragEnd={() => s.setDragId(null)}
      onClick={() => router.push(`/dashboard/jobs/${j.id}`)}
      className="cursor-pointer rounded-lg border border-line bg-paper p-2.5 transition-colors hover:border-ink/20 active:opacity-60"
    >
      <p className="truncate text-[12px] font-medium text-ink">{j.customer}</p>
      <div className="mt-2 flex items-center justify-between gap-2">
        <StatusBadge {...JOB_STATUS_META[j.status]} size="sm" />
        <AssignMenu j={j} s={s} />
      </div>
    </div>
  );
}

/** Compact one-line event for the dense month grid (drag + click; assign via day/week). */
function MonthChip({ j, s }: { j: JobRow; s: Sched }) {
  const router = useRouter();
  const { icon: Icon, tint } = JOB_STATUS_META[j.status];
  return (
    <div
      draggable
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        s.setDragId(j.id);
      }}
      onDragEnd={() => s.setDragId(null)}
      onClick={() => router.push(`/dashboard/jobs/${j.id}`)}
      className="flex cursor-pointer items-center gap-1.5 rounded-md border border-line bg-paper px-1.5 py-1 transition-colors hover:border-ink/20 active:opacity-60"
    >
      <Icon className={`h-3 w-3 shrink-0 ${tint}`} />
      <span className="truncate text-[11px] text-ink">{j.customer}</span>
    </div>
  );
}

function DayColumn({ day, jobs, todayISO, s, full }: { day: Date; jobs: JobRow[]; todayISO: string; s: Sched; full?: boolean }) {
  const iso = isoOf(day);
  const isToday = iso === todayISO;
  const wd = (day.getUTCDay() + 6) % 7;
  const [over, setOver] = useState(false);
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!over) setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={() => {
        setOver(false);
        s.dropOn(iso);
      }}
      className={`flex min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border bg-canvas/50 transition-colors ${
        over ? "border-ink/40 ring-1 ring-ink/15" : "border-line"
      }`}
    >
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
          <JobCard key={j.id} j={j} s={s} />
        ))}
        {jobs.length === 0 ? <p className="px-1 py-3 text-center text-[12px] text-faint">—</p> : null}
      </div>
    </div>
  );
}

function MonthCell({ day, month, todayISO, jobs, s }: { day: Date; month: number; todayISO: string; jobs: JobRow[]; s: Sched }) {
  const iso = isoOf(day);
  const inMonth = day.getUTCMonth() === month;
  const isToday = iso === todayISO;
  const [over, setOver] = useState(false);
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!over) setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={() => {
        setOver(false);
        s.dropOn(iso);
      }}
      className={`flex min-h-0 min-w-0 flex-col gap-1 overflow-hidden border-b border-r border-line p-1.5 transition-colors ${
        over ? "bg-ink/5" : inMonth ? "" : "bg-canvas/40"
      }`}
    >
      <span
        className={`flex h-5 min-w-5 items-center justify-center self-start rounded-full px-1 text-[11px] font-medium ${
          isToday ? "bg-ink text-white" : inMonth ? "text-ink" : "text-faint"
        }`}
      >
        {day.getUTCDate()}
      </span>
      <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-hidden">
        {jobs.slice(0, 3).map((j) => (
          <MonthChip key={j.id} j={j} s={s} />
        ))}
        {jobs.length > 3 ? <span className="px-1 text-[10px] text-faint">+{jobs.length - 3} more</span> : null}
      </div>
    </div>
  );
}

export default function ScheduleView({ jobs, staff, todayISO }: { jobs: JobRow[]; staff: StaffLite[]; todayISO: string }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [view, setView] = useState<View>("week");
  const [anchorISO, setAnchorISO] = useState(todayISO);
  const [dragId, setDragId] = useState<string | null>(null);
  const anchor = parseISO(anchorISO);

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

  function dropOn(iso: string | null) {
    const id = dragId;
    setDragId(null);
    if (!id) return;
    const job = jobs.find((j) => j.id === id);
    if (job && (job.scheduledAt ? job.scheduledAt.slice(0, 10) : null) === iso) return; // no move
    start(async () => {
      await updateJobMeta(id, { scheduledAt: iso });
      router.refresh();
    });
  }
  function dispatch(jobId: string, staffId: string) {
    start(async () => {
      await reassignJob(jobId, staffId);
      router.refresh();
    });
  }
  const sched: Sched = { staff, dragId, setDragId, dropOn, dispatch };

  function step(dir: -1 | 1) {
    const next = view === "month" ? addMonths(anchor, dir) : addDays(anchor, dir * (view === "week" ? 7 : 1));
    setAnchorISO(isoOf(next));
  }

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
        {busy ? <Loader2 className="h-4 w-4 animate-spin text-faint" /> : null}

        <div className="ml-auto inline-flex rounded-full border border-line bg-canvas p-0.5">
          {(["day", "week", "month"] as View[]).map((v) => (
            <button key={v} onClick={() => setView(v)} className={segBtn(view === v)}>
              {v}
            </button>
          ))}
        </div>
      </div>

      <div className="flex min-h-0 flex-1 gap-3">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {view === "month" ? (
            <MonthGrid anchor={anchor} todayISO={todayISO} jobsOn={jobsOn} s={sched} />
          ) : view === "week" ? (
            <div className="grid min-h-0 flex-1 grid-cols-2 gap-3 overflow-y-auto sm:grid-cols-4 lg:grid-cols-7">
              {weekDays.map((d) => (
                <DayColumn key={isoOf(d)} day={d} todayISO={todayISO} jobs={jobsOn(d)} s={sched} />
              ))}
            </div>
          ) : (
            <div className="min-h-0 flex-1">
              <DayColumn day={anchor} todayISO={todayISO} jobs={jobsOn(anchor)} s={sched} full />
            </div>
          )}
        </div>

        {/* Unscheduled rail — drop a card here to clear its date (WEB-200). */}
        <aside
          onDragOver={(e) => e.preventDefault()}
          onDrop={() => sched.dropOn(null)}
          className="hidden w-64 shrink-0 flex-col overflow-hidden rounded-2xl border border-line bg-canvas/50 lg:flex"
        >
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
                <p className="px-1 pb-1 text-[11px] text-faint">Drag a job onto a day to schedule it.</p>
                {unscheduled.map((j) => (
                  <JobCard key={j.id} j={j} s={sched} />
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
  s,
}: {
  anchor: Date;
  todayISO: string;
  jobsOn: (d: Date) => JobRow[];
  s: Sched;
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
        {cells.map((d) => (
          <MonthCell key={isoOf(d)} day={d} month={month} todayISO={todayISO} jobs={jobsOn(d)} s={s} />
        ))}
      </div>
    </div>
  );
}
