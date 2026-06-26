"use client";

import { createContext, useContext, useMemo, useRef, useState, useTransition, type ComponentType } from "react";
import { useRouter } from "next/navigation";
import {
  Calendar as RBCalendar,
  dateFnsLocalizer,
  Views,
  type View,
  type CalendarProps,
} from "react-big-calendar";
import withDragAndDrop, { type withDragAndDropProps } from "react-big-calendar/lib/addons/dragAndDrop";
import { format, parse, startOfWeek, getDay } from "date-fns";
import { enGB } from "date-fns/locale";
import "react-big-calendar/lib/css/react-big-calendar.css";
import "react-big-calendar/lib/addons/dragAndDrop/styles.css";
import "./schedule-calendar.css";
import { ChevronLeft, ChevronRight, ChevronDown, Calendar, Check, Loader2, X } from "@/lib/icons";
import { JOB_STATUS_META, type JobRow, type StaffLite } from "@/lib/jobs-types";
import { StatusBadge } from "./StatusBadge";
import { Menu, MenuButton, MenuItems } from "./Menu";
import Avatar from "./Avatar";
import { updateJobMeta, reassignJob } from "@/app/dashboard/jobs/actions";
import { rotateCalendarToken } from "@/app/dashboard/schedule/actions";

/**
 * Schedule calendar (WEB-204) — react-big-calendar (NOT hand-rolled). Day/Week are a
 * full-day time-grid with the now-line + precise minute placement; drag to move,
 * drag the bottom edge to set duration (WEB-203), drag a rail job in to schedule.
 * Jobs are our custom event card; the toolbar + engineer filter (WEB-201) are ours.
 * Dates are wall-clock (`scheduled_at` is a JSONB string, date-only = all-day).
 */

const PICK_ITEM = "flex w-full items-center justify-between gap-2 px-4 py-2 text-[13px] text-muted hover:bg-canvas hover:text-ink";
const localizer = dateFnsLocalizer({ format, parse, startOfWeek, getDay, locales: { "en-GB": enGB } });

type Evt = { id: string; title: string; start: Date; end: Date; allDay: boolean; job: JobRow };
type Parsed = { dateISO: string; minutes: number | null };

const DnDCalendar = withDragAndDrop<Evt, object>(RBCalendar as ComponentType<CalendarProps<Evt, object>>);

const pad2 = (n: number) => String(n).padStart(2, "0");
function parseSched(s: string | null): Parsed | null {
  if (!s) return null;
  const dateISO = s.slice(0, 10);
  const t = s.length > 10 && s[10] === "T" ? s.slice(11, 16) : null;
  return { dateISO, minutes: t ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)) : null };
}
function localDate(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
}
function localDateTime(iso: string, minutes: number): Date {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d, Math.floor(minutes / 60), minutes % 60);
}
function fmtDate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
function fmtDateTime(d: Date): string {
  return `${fmtDate(d)}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

// Custom event card needs staff + handlers, but RBC renders it with only { event } —
// so they come through context.
type SchedCtxValue = { staff: StaffLite[]; dispatch: (jobId: string, staffId: string) => void; unschedule: (jobId: string) => void };
const SchedCtx = createContext<SchedCtxValue | null>(null);

function EventMenu({ job }: { job: JobRow }) {
  const ctx = useContext(SchedCtx);
  // Employees can't dispatch/unschedule (RLS) and have no staff list — show a plain avatar.
  if (!ctx || ctx.staff.length === 0) return <Avatar name={job.assignedName} size="xs" />;
  return (
    <div onMouseDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
      <Menu>
        <MenuButton title="Assign" className="rounded-full p-0.5 transition-colors hover:bg-canvas data-[open]:bg-canvas">
          <Avatar name={job.assignedName} size="xs" />
        </MenuButton>
        <MenuItems align="end" width={210} className="max-h-64 overflow-y-auto">
          {ctx.staff.map((m) => (
            <button key={m.id} onClick={() => ctx.dispatch(job.id, m.id)} className={PICK_ITEM}>
              <span className="flex items-center gap-2">
                <Avatar name={m.name} size="xs" />
                {m.isSelf ? `${m.name} (you)` : m.name}
              </span>
              {job.assignedTo === m.id ? <Check className="h-3.5 w-3.5 text-ink" /> : null}
            </button>
          ))}
          <div className="my-1 h-px bg-line" />
          <button onClick={() => ctx.unschedule(job.id)} className={PICK_ITEM}>
            <span className="flex items-center gap-2">
              <X className="h-3.5 w-3.5" /> Unschedule
            </span>
          </button>
        </MenuItems>
      </Menu>
    </div>
  );
}

function EventCard({ event }: { event: Evt }) {
  const j = event.job;
  const { icon: Icon, tint } = JOB_STATUS_META[j.status];
  const time = event.allDay ? null : `${pad2(event.start.getHours())}:${pad2(event.start.getMinutes())}`;
  return (
    <div className="flex h-full flex-col gap-0.5 overflow-hidden rounded-md border border-line bg-paper px-1.5 py-1">
      <div className="flex items-center gap-1">
        <Icon className={`h-3 w-3 shrink-0 ${tint}`} />
        <span className="truncate text-[11px] font-medium text-ink">{j.customer}</span>
      </div>
      <div className="flex items-center justify-between gap-1">
        {time ? <span className="text-[10px] text-faint">{time}</span> : <span />}
        <EventMenu job={j} />
      </div>
    </div>
  );
}

function RailCard({ j, onDragStart }: { j: JobRow; onDragStart: (j: JobRow) => void }) {
  const router = useRouter();
  return (
    <div
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text", j.id);
        e.dataTransfer.effectAllowed = "move";
        onDragStart(j);
      }}
      onClick={() => router.push(`/dashboard/jobs/${j.id}`)}
      className="cursor-pointer rounded-lg border border-line bg-paper p-2.5 transition-colors hover:border-ink/20 active:opacity-60"
    >
      <p className="truncate text-[12px] font-medium text-ink">{j.customer}</p>
      <div className="mt-2 flex items-center justify-between gap-2">
        <StatusBadge {...JOB_STATUS_META[j.status]} size="sm" />
        <Avatar name={j.assignedName} size="xs" />
      </div>
    </div>
  );
}

/** "Subscribe in your calendar" (WEB-202) — the per-user .ics feed URL + reset. */
function SubscribeMenu({ token }: { token: string }) {
  const [tok, setTok] = useState(token);
  const [copied, setCopied] = useState(false);
  const [busy, start] = useTransition();
  const path = `/api/schedule/${tok}.ics`;
  const url = typeof window !== "undefined" ? window.location.origin + path : path;
  return (
    <Menu>
      <MenuButton className="flex items-center gap-1.5 rounded-full border border-line bg-paper px-3 py-1.5 text-[12px] font-medium text-muted transition-colors hover:text-ink data-[open]:text-ink">
        <Calendar className="h-3.5 w-3.5" /> Subscribe
      </MenuButton>
      <MenuItems align="end" width={340} closeOnClick={false} className="p-3">
        <p className="text-[13px] font-medium text-ink">Add to your calendar</p>
        <p className="mt-1 text-[12px] text-muted">
          Subscribe to this link in Google, Apple or Outlook to see your scheduled jobs (read-only, refreshes hourly).
        </p>
        <div className="mt-2 flex items-center gap-1.5">
          <input
            readOnly
            value={url}
            onFocus={(e) => e.currentTarget.select()}
            className="min-w-0 flex-1 rounded-lg border border-line bg-canvas px-2.5 py-1.5 text-[12px] text-muted outline-none"
          />
          <button
            onClick={() => {
              void navigator.clipboard?.writeText(url);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
            className="shrink-0 rounded-lg border border-line bg-paper px-3 py-1.5 text-[12px] font-medium text-ink hover:bg-canvas"
          >
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
        <button
          onClick={() => start(async () => {
            const r = await rotateCalendarToken();
            if (r.token) setTok(r.token);
          })}
          disabled={busy}
          className="mt-2.5 flex items-center gap-1.5 text-[12px] text-muted hover:text-ink disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : null} Reset link (revokes the old one)
        </button>
      </MenuItems>
    </Menu>
  );
}

export default function ScheduleView({
  jobs,
  staff,
  todayISO,
  feedToken,
}: {
  jobs: JobRow[];
  staff: StaffLite[];
  todayISO: string;
  feedToken: string | null;
}) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [view, setView] = useState<View>(Views.WEEK);
  const [anchorISO, setAnchorISO] = useState(todayISO);
  const [engineer, setEngineer] = useState<string>("all");
  const draggedRef = useRef<JobRow | null>(null);

  const visibleJobs = useMemo(() => {
    if (engineer === "all") return jobs;
    if (engineer === "unassigned") return jobs.filter((j) => !j.assignedTo);
    return jobs.filter((j) => j.assignedTo === engineer);
  }, [jobs, engineer]);

  const events = useMemo<Evt[]>(() => {
    const out: Evt[] = [];
    for (const j of visibleJobs) {
      const p = parseSched(j.scheduledAt);
      if (!p) continue;
      if (p.minutes == null) {
        const d = localDate(p.dateISO);
        out.push({ id: j.id, title: j.customer, start: d, end: d, allDay: true, job: j });
      } else {
        const s = localDateTime(p.dateISO, p.minutes);
        const e = new Date(s.getTime() + (j.estimatedDuration || 60) * 60000);
        out.push({ id: j.id, title: j.customer, start: s, end: e, allDay: false, job: j });
      }
    }
    return out;
  }, [visibleJobs]);
  const unscheduled = useMemo(() => visibleJobs.filter((j) => !j.scheduledAt), [visibleJobs]);

  function persist(id: string, value: string | null, mins?: number) {
    start(async () => {
      await updateJobMeta(id, mins != null ? { scheduledAt: value, estimatedDuration: mins } : { scheduledAt: value });
      router.refresh();
    });
  }
  const minutesBetween = (a: Date, b: Date) => Math.max(15, Math.round((b.getTime() - a.getTime()) / 60000));

  const onEventDrop: withDragAndDropProps<Evt>["onEventDrop"] = ({ event, start: s, end: e, isAllDay }) => {
    const st = new Date(s as Date);
    if (isAllDay) {
      persist(event.job.id, fmtDate(st));
      return;
    }
    persist(event.job.id, fmtDateTime(st), minutesBetween(st, new Date(e as Date)));
  };
  const onEventResize: withDragAndDropProps<Evt>["onEventResize"] = ({ event, start: s, end: e }) => {
    const st = new Date(s as Date);
    persist(event.job.id, fmtDateTime(st), minutesBetween(st, new Date(e as Date)));
  };
  const onDropFromOutside: withDragAndDropProps<Evt>["onDropFromOutside"] = ({ start: s, allDay }) => {
    const j = draggedRef.current;
    draggedRef.current = null;
    if (!j) return;
    const st = new Date(s as Date);
    persist(j.id, allDay ? fmtDate(st) : fmtDateTime(st), j.estimatedDuration);
  };

  const schedCtx: SchedCtxValue = {
    staff,
    dispatch: (jobId, staffId) =>
      start(async () => {
        await reassignJob(jobId, staffId);
        router.refresh();
      }),
    unschedule: (jobId) => persist(jobId, null),
  };

  function step(dir: -1 | 1) {
    const d = localDate(anchorISO);
    if (view === Views.MONTH) d.setMonth(d.getMonth() + dir);
    else d.setDate(d.getDate() + dir * (view === Views.WEEK ? 7 : 1));
    setAnchorISO(fmtDate(d));
  }

  const anchor = localDate(anchorISO);
  const min = new Date(1970, 0, 1, 0, 0, 0);
  const max = new Date(1970, 0, 1, 23, 59, 59);
  const scrollToTime = new Date(1970, 0, 1, 6, 0, 0);

  const engineerLabel =
    engineer === "all" ? "All engineers" : engineer === "unassigned" ? "Unassigned" : staff.find((m) => m.id === engineer)?.name ?? "Engineer";
  const arrow =
    "flex h-7 w-7 items-center justify-center rounded-full bg-paper text-muted shadow-button transition-colors hover:text-ink";
  const segBtn = (active: boolean) =>
    `rounded-full px-3 py-1 text-[12px] font-medium capitalize transition-colors ${active ? "bg-paper text-ink shadow-button" : "text-muted hover:text-ink"}`;
  const titleFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const title = view === Views.MONTH ? new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" }).format(anchor) : titleFmt.format(anchor);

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
          {feedToken ? <SubscribeMenu token={feedToken} /> : null}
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
            {([Views.DAY, Views.WEEK, Views.MONTH] as View[]).map((v) => (
              <button key={v} onClick={() => setView(v)} className={segBtn(view === v)}>
                {v}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 gap-3">
        <div className="min-h-0 min-w-0 flex-1">
          <SchedCtx.Provider value={schedCtx}>
            <DnDCalendar
              localizer={localizer}
              culture="en-GB"
              events={events}
              date={anchor}
              onNavigate={(d: Date) => setAnchorISO(fmtDate(d))}
              view={view}
              onView={(v: View) => setView(v)}
              views={[Views.DAY, Views.WEEK, Views.MONTH]}
              toolbar={false}
              popup
              components={{ event: EventCard }}
              min={min}
              max={max}
              scrollToTime={scrollToTime}
              step={30}
              timeslots={2}
              dayLayoutAlgorithm="no-overlap"
              resizable
              selectable
              draggableAccessor={() => true}
              onEventDrop={onEventDrop}
              onEventResize={onEventResize}
              onDropFromOutside={onDropFromOutside}
              dragFromOutsideItem={
                (() => {
                  const j = draggedRef.current;
                  return j ? { id: j.id, title: j.customer, start: new Date(), end: new Date(), allDay: false, job: j } : null;
                }) as () => Evt
              }
              onSelectEvent={(e: Evt) => router.push(`/dashboard/jobs/${e.job.id}`)}
              style={{ height: "100%" }}
            />
          </SchedCtx.Provider>
        </div>

        {/* Unscheduled rail — drag a job onto the calendar to schedule it. */}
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
                <p className="px-1 pb-1 text-[11px] text-faint">Drag a job onto a day or time slot.</p>
                {unscheduled.map((j) => (
                  <RailCard key={j.id} j={j} onDragStart={(job) => (draggedRef.current = job)} />
                ))}
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
