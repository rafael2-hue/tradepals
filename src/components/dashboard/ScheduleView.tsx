"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, ChevronDown, Calendar, Check, Clock, Loader2 } from "@/lib/icons";
import { JOB_STATUS_META, type JobRow, type StaffLite } from "@/lib/jobs-types";
import { StatusBadge } from "./StatusBadge";
import { Menu, MenuButton, MenuItems } from "./Menu";
import Avatar from "./Avatar";
import { updateJobMeta, reassignJob } from "@/app/dashboard/jobs/actions";

/**
 * Schedule calendar (WEB-199 / WEB-200). Jobs plot by their scheduled date+time
 * (`scheduled_at`, a wall-clock string in the quote JSONB → `JobRow.scheduledAt`).
 * Day / Week are an hourly **time-grid** — a job sits in its hour; Month is day-level.
 * Drag a job onto an hour slot to set day+time, onto the all-day band for a dateless
 * day, or onto the rail to unschedule; the time chip is a `<input type="time">` for an
 * exact time. Legacy date-only values render in the all-day band. Admin-only surface.
 */

type View = "day" | "week" | "month";
type Parsed = { dateISO: string; time: string | null; minutes: number | null };

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const WEEKDAYS_FULL = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_FULL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const PICK_ITEM = "flex w-full items-center justify-between gap-2 px-4 py-2 text-[13px] text-muted hover:bg-canvas hover:text-ink";

const pad2 = (n: number) => String(n).padStart(2, "0");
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
/** Split a `scheduled_at` string into date + (optional) time. Wall-clock, no TZ math. */
function parseSched(s: string | null): Parsed | null {
  if (!s) return null;
  const dateISO = s.slice(0, 10);
  const time = s.length > 10 && s[10] === "T" ? s.slice(11, 16) : null;
  const minutes = time ? Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5)) : null;
  return { dateISO, time, minutes };
}
function hourLabel(h: number): string {
  const ap = h < 12 ? "am" : "pm";
  const h12 = ((h + 11) % 12) + 1;
  return `${h12}${ap}`;
}

type Sched = {
  staff: StaffLite[];
  dragId: string | null;
  setDragId: (id: string | null) => void;
  dropSlot: (dayISO: string, hour: number) => void;
  dropAllDay: (dayISO: string) => void;
  dropMonth: (dayISO: string) => void;
  unschedule: () => void;
  dispatch: (jobId: string, staffId: string) => void;
  setTime: (jobId: string, dayISO: string, hhmm: string) => void;
};

function dragProps(id: string, s: Sched) {
  return {
    draggable: true,
    onDragStart: (e: React.DragEvent) => {
      e.dataTransfer.effectAllowed = "move";
      s.setDragId(id);
    },
    onDragEnd: () => s.setDragId(null),
  };
}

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

/** The job's time as a `<input type="time">` popover (WEB-200 — exact time). */
function TimeControl({ j, dayISO, time, s }: { j: JobRow; dayISO: string; time: string | null; s: Sched }) {
  return (
    <div onClick={(e) => e.stopPropagation()}>
      <Menu>
        <MenuButton
          title="Set time"
          className="flex items-center gap-1 rounded-md px-1 py-0.5 text-[11px] text-muted transition-colors hover:bg-canvas hover:text-ink data-[open]:bg-canvas"
        >
          <Clock className="h-3 w-3" />
          {time ?? "Set time"}
        </MenuButton>
        <MenuItems align="start" width={150} closeOnClick={false} className="p-2">
          <input
            type="time"
            defaultValue={time ?? ""}
            onChange={(e) => s.setTime(j.id, dayISO, e.target.value)}
            className="w-full rounded-lg border border-line bg-canvas px-2 py-1.5 text-[13px] text-ink outline-none focus:border-ink/40"
          />
        </MenuItems>
      </Menu>
    </div>
  );
}

/** Roomy card — all-day band, day-view, and the unscheduled rail. */
function JobCard({ j, s }: { j: JobRow; s: Sched }) {
  const router = useRouter();
  return (
    <div
      {...dragProps(j.id, s)}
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

/** Compact timed event inside an hour cell (day/week grid). */
function TimedCard({ j, dayISO, time, s }: { j: JobRow; dayISO: string; time: string | null; s: Sched }) {
  const router = useRouter();
  const { icon: Icon, tint } = JOB_STATUS_META[j.status];
  return (
    <div
      {...dragProps(j.id, s)}
      onClick={() => router.push(`/dashboard/jobs/${j.id}`)}
      className="cursor-pointer rounded-md border border-line bg-paper px-1.5 py-1 transition-colors hover:border-ink/20 active:opacity-60"
    >
      <div className="flex items-center gap-1.5">
        <Icon className={`h-3 w-3 shrink-0 ${tint}`} />
        <span className="truncate text-[11px] font-medium text-ink">{j.customer}</span>
      </div>
      <div className="mt-0.5 flex items-center justify-between gap-1">
        <TimeControl j={j} dayISO={dayISO} time={time} s={s} />
        <AssignMenu j={j} s={s} />
      </div>
    </div>
  );
}

function MonthChip({ j, s }: { j: JobRow; s: Sched }) {
  const router = useRouter();
  const { icon: Icon, tint } = JOB_STATUS_META[j.status];
  const time = parseSched(j.scheduledAt)?.time;
  return (
    <div
      {...dragProps(j.id, s)}
      onClick={() => router.push(`/dashboard/jobs/${j.id}`)}
      className="flex cursor-pointer items-center gap-1 rounded-md border border-line bg-paper px-1.5 py-1 transition-colors hover:border-ink/20 active:opacity-60"
    >
      <Icon className={`h-3 w-3 shrink-0 ${tint}`} />
      {time ? <span className="shrink-0 text-[10px] text-faint">{time}</span> : null}
      <span className="truncate text-[11px] text-ink">{j.customer}</span>
    </div>
  );
}

/** A drop target wrapper that highlights on drag-over. */
function Drop({ onDrop, className, children }: { onDrop: () => void; className: string; children: React.ReactNode }) {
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
        onDrop();
      }}
      className={`${className} ${over ? "bg-ink/[0.06]" : ""}`}
    >
      {children}
    </div>
  );
}

function TimeGrid({ days, todayISO, byDay, s }: { days: Date[]; todayISO: string; byDay: Map<string, JobRow[]>; s: Sched }) {
  // Hour range covers 7–19 by default, expanded to fit any timed job.
  let lo = 7;
  let hi = 19;
  for (const d of days) {
    for (const j of byDay.get(isoOf(d)) ?? []) {
      const p = parseSched(j.scheduledAt);
      if (p?.minutes != null) {
        const h = Math.floor(p.minutes / 60);
        lo = Math.min(lo, h);
        hi = Math.max(hi, h + 1);
      }
    }
  }
  lo = Math.max(0, lo);
  hi = Math.min(24, Math.max(hi, lo + 1));
  const hours = Array.from({ length: hi - lo }, (_, i) => lo + i);
  const cols = `3.25rem repeat(${days.length}, minmax(0, 1fr))`;

  const split = (d: Date) => {
    const all: JobRow[] = [];
    const timed: { j: JobRow; p: Parsed }[] = [];
    for (const j of byDay.get(isoOf(d)) ?? []) {
      const p = parseSched(j.scheduledAt);
      if (p?.minutes != null) timed.push({ j, p });
      else all.push(j);
    }
    return { all, timed };
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-line">
      {/* Day headers */}
      <div className="grid shrink-0 border-b border-line bg-canvas/50" style={{ gridTemplateColumns: cols }}>
        <div />
        {days.map((d) => {
          const wd = (d.getUTCDay() + 6) % 7;
          const isToday = isoOf(d) === todayISO;
          return (
            <div key={isoOf(d)} className="flex items-center justify-center gap-1.5 border-l border-line px-2 py-1.5">
              <span className="text-[11px] font-medium text-faint">{days.length === 1 ? WEEKDAYS_FULL[wd] : WEEKDAYS[wd]}</span>
              {isToday ? (
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-ink text-[11px] font-semibold text-white">
                  {d.getUTCDate()}
                </span>
              ) : (
                <span className="text-[13px] font-semibold text-ink">{d.getUTCDate()}</span>
              )}
            </div>
          );
        })}
      </div>

      {/* All-day band (dateless jobs) */}
      <div className="grid shrink-0 border-b border-line" style={{ gridTemplateColumns: cols }}>
        <div className="px-1 py-1 text-right text-[10px] text-faint">all-day</div>
        {days.map((d) => (
          <Drop
            key={isoOf(d)}
            onDrop={() => s.dropAllDay(isoOf(d))}
            className="flex min-h-[40px] flex-col gap-1 border-l border-line p-1"
          >
            {split(d).all.map((j) => (
              <JobCard key={j.id} j={j} s={s} />
            ))}
          </Drop>
        ))}
      </div>

      {/* Hour rows */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {hours.map((h) => (
          <div key={h} className="grid" style={{ gridTemplateColumns: cols }}>
            <div className="-mt-2 px-1 text-right text-[10px] text-faint">{hourLabel(h)}</div>
            {days.map((d) => {
              const timed = split(d).timed.filter(({ p }) => Math.floor((p.minutes ?? 0) / 60) === h);
              return (
                <Drop
                  key={isoOf(d)}
                  onDrop={() => s.dropSlot(isoOf(d), h)}
                  className="flex min-h-[52px] flex-col gap-1 border-l border-t border-line p-1"
                >
                  {timed
                    .sort((a, b) => (a.p.minutes ?? 0) - (b.p.minutes ?? 0))
                    .map(({ j, p }) => (
                      <TimedCard key={j.id} j={j} dayISO={isoOf(d)} time={p.time} s={s} />
                    ))}
                </Drop>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

function MonthCell({ day, month, todayISO, jobs, s }: { day: Date; month: number; todayISO: string; jobs: JobRow[]; s: Sched }) {
  const inMonth = day.getUTCMonth() === month;
  const isToday = isoOf(day) === todayISO;
  // Timed first (by time), then all-day.
  const sorted = [...jobs].sort((a, b) => (parseSched(a.scheduledAt)?.minutes ?? 1e9) - (parseSched(b.scheduledAt)?.minutes ?? 1e9));
  return (
    <Drop
      onDrop={() => s.dropMonth(isoOf(day))}
      className={`flex min-h-0 min-w-0 flex-col gap-1 overflow-hidden border-b border-r border-line p-1.5 ${inMonth ? "" : "bg-canvas/40"}`}
    >
      <span
        className={`flex h-5 min-w-5 items-center justify-center self-start rounded-full px-1 text-[11px] font-medium ${
          isToday ? "bg-ink text-white" : inMonth ? "text-ink" : "text-faint"
        }`}
      >
        {day.getUTCDate()}
      </span>
      <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-hidden">
        {sorted.slice(0, 3).map((j) => (
          <MonthChip key={j.id} j={j} s={s} />
        ))}
        {sorted.length > 3 ? <span className="px-1 text-[10px] text-faint">+{sorted.length - 3} more</span> : null}
      </div>
    </Drop>
  );
}

function MonthGrid({ anchor, todayISO, byDay, s }: { anchor: Date; todayISO: string; byDay: Map<string, JobRow[]>; s: Sched }) {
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
          <MonthCell key={isoOf(d)} day={d} month={month} todayISO={todayISO} jobs={byDay.get(isoOf(d)) ?? []} s={s} />
        ))}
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
  const [engineer, setEngineer] = useState<string>("all"); // per-engineer filter (WEB-201, admins only)
  const anchor = parseISO(anchorISO);

  // Employees only ever have their own jobs (listJobs scoping); admins can narrow to one engineer.
  const visibleJobs = useMemo(() => {
    if (engineer === "all") return jobs;
    if (engineer === "unassigned") return jobs.filter((j) => !j.assignedTo);
    return jobs.filter((j) => j.assignedTo === engineer);
  }, [jobs, engineer]);

  const { byDay, unscheduled } = useMemo(() => {
    const m = new Map<string, JobRow[]>();
    const none: JobRow[] = [];
    for (const j of visibleJobs) {
      const p = parseSched(j.scheduledAt);
      if (!p) {
        none.push(j);
        continue;
      }
      const arr = m.get(p.dateISO);
      if (arr) arr.push(j);
      else m.set(p.dateISO, [j]);
    }
    return { byDay: m, unscheduled: none };
  }, [visibleJobs]);

  function write(id: string, value: string | null) {
    start(async () => {
      await updateJobMeta(id, { scheduledAt: value });
      router.refresh();
    });
  }
  const takeDrag = () => {
    const id = dragId;
    setDragId(null);
    return id;
  };

  const sched: Sched = {
    staff,
    dragId,
    setDragId,
    dropSlot: (dayISO, hour) => {
      const id = takeDrag();
      if (id) write(id, `${dayISO}T${pad2(hour)}:00`);
    },
    dropAllDay: (dayISO) => {
      const id = takeDrag();
      if (id) write(id, dayISO);
    },
    dropMonth: (dayISO) => {
      const id = takeDrag();
      if (!id) return;
      const t = parseSched(jobs.find((j) => j.id === id)?.scheduledAt ?? null)?.time;
      write(id, t ? `${dayISO}T${t}` : dayISO);
    },
    unschedule: () => {
      const id = takeDrag();
      if (id) write(id, null);
    },
    dispatch: (jobId, staffId) =>
      start(async () => {
        await reassignJob(jobId, staffId);
        router.refresh();
      }),
    setTime: (id, dayISO, hhmm) => write(id, hhmm ? `${dayISO}T${hhmm}` : dayISO),
  };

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
  const engineerLabel =
    engineer === "all" ? "All engineers" : engineer === "unassigned" ? "Unassigned" : staff.find((m) => m.id === engineer)?.name ?? "Engineer";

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

        <div className="ml-auto flex items-center gap-2">
          {/* Per-engineer filter (WEB-201) — admins only (staff is empty for employees). */}
          {staff.length > 0 ? (
            <Menu>
              <MenuButton className="flex items-center gap-1.5 rounded-full border border-line bg-paper px-3 py-1.5 text-[12px] font-medium text-muted transition-colors hover:text-ink data-[open]:text-ink">
                {engineerLabel}
                <ChevronDown className="h-3 w-3" />
              </MenuButton>
              <MenuItems align="end" width={210} className="max-h-64 overflow-y-auto">
                <button onClick={() => setEngineer("all")} className={PICK_ITEM}>
                  All engineers
                  {engineer === "all" ? <Check className="h-3.5 w-3.5 text-ink" /> : null}
                </button>
                <button onClick={() => setEngineer("unassigned")} className={PICK_ITEM}>
                  Unassigned
                  {engineer === "unassigned" ? <Check className="h-3.5 w-3.5 text-ink" /> : null}
                </button>
                {staff.map((m) => (
                  <button key={m.id} onClick={() => setEngineer(m.id)} className={PICK_ITEM}>
                    <span className="flex items-center gap-2">
                      <Avatar name={m.name} size="xs" />
                      {m.isSelf ? `${m.name} (you)` : m.name}
                    </span>
                    {engineer === m.id ? <Check className="h-3.5 w-3.5 text-ink" /> : null}
                  </button>
                ))}
              </MenuItems>
            </Menu>
          ) : null}
          <div className="inline-flex rounded-full border border-line bg-canvas p-0.5">
            {(["day", "week", "month"] as View[]).map((v) => (
              <button key={v} onClick={() => setView(v)} className={segBtn(view === v)}>
                {v}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 gap-3">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {view === "month" ? (
            <MonthGrid anchor={anchor} todayISO={todayISO} byDay={byDay} s={sched} />
          ) : (
            <TimeGrid days={view === "week" ? weekDays : [anchor]} todayISO={todayISO} byDay={byDay} s={sched} />
          )}
        </div>

        {/* Unscheduled rail — drop a card here to clear its date (WEB-200). */}
        <Drop
          onDrop={sched.unschedule}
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
                <p className="px-1 pb-1 text-[11px] text-faint">Drag a job onto a day or time slot.</p>
                {unscheduled.map((j) => (
                  <JobCard key={j.id} j={j} s={sched} />
                ))}
              </>
            )}
          </div>
        </Drop>
      </div>
    </div>
  );
}
