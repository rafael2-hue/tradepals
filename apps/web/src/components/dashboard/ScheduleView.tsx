"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState, useTransition, type ComponentType } from "react";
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
import { ChevronLeft, ChevronRight, ChevronDown, Calendar, Check, Loader2, X, Warning, CraneTower, ShieldCheck } from "@/lib/icons";
import { JOB_STATUS_META, type JobRow, type StaffLite } from "@/lib/jobs-types";
import { StatusBadge, statusTone } from "./StatusBadge";
import { Menu, MenuButton, MenuItems } from "./Menu";
import Avatar from "./Avatar";
import { updateJobMeta, reassignJob } from "@/app/dashboard/jobs/actions";
import { rotateCalendarToken, quickCreateJob } from "@/app/dashboard/schedule/actions";
import Tip from "./Tip";

/**
 * Schedule calendar (WEB-204) — react-big-calendar (NOT hand-rolled). Day/Week are a
 * full-day time-grid with the now-line + precise minute placement; drag to move,
 * drag the bottom edge to set duration (WEB-203), drag a rail job in to schedule.
 * Slots snap to 15 min; dragging a rail job in shows a live START–END target preview
 * and placed blocks read their START–END from the job's duration (WEB-415).
 * Jobs are our custom event card; the toolbar + engineer filter (WEB-201) are ours.
 * Dates are wall-clock (`scheduled_at` is a JSONB string, date-only = all-day).
 */

const PICK_ITEM = "flex w-full items-center justify-between gap-2 px-4 py-2 text-[13px] text-muted hover:bg-canvas hover:text-ink";
const localizer = dateFnsLocalizer({ format, parse, startOfWeek, getDay, locales: { "en-GB": enGB } });

// A calendar entry is either a job (draggable/editable) or a read-only marker for a
// project deadline / certificate re-inspection date (WEB-354). `job` is set only for
// kind === "job"; markers carry a deep-link `href` and are never draggable.
type EvtKind = "job" | "project" | "cert";
type Evt = {
  id: string;
  title: string;
  start: Date;
  end: Date;
  allDay: boolean;
  conflict: boolean;
  kind: EvtKind;
  job?: JobRow;
  href?: string;
  preview?: boolean; // WEB-415 — the live drag-from-outside placeholder (snapped target time)
};
type ProjectDeadline = { id: string; name: string; dueOn: string };
type CertReinspection = { id: string; client: string; date: string };
type Parsed = { dateISO: string; minutes: number | null };

const DnDCalendar = withDragAndDrop<Evt, object>(RBCalendar as ComponentType<CalendarProps<Evt, object>>);

// Stable per-engineer accent colour (WEB-205) — restrained palette, never blue (money-only).
const ENGINEER_COLORS = ["bg-rose-400", "bg-amber-400", "bg-emerald-400", "bg-violet-400", "bg-orange-400", "bg-teal-400", "bg-fuchsia-500", "bg-lime-500", "bg-pink-400", "bg-red-400"];
function engineerColor(id: string | null): string {
  if (!id) return "bg-zinc-300";
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return ENGINEER_COLORS[h % ENGINEER_COLORS.length];
}

const pad2 = (n: number) => String(n).padStart(2, "0");
const fmtHM = (d: Date) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; // WEB-415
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

// Read-only marker card (WEB-354) — project deadline / cert re-inspection. Colour-coded
// with a restrained accent (never blue — blue is money-only, design rule #2).
const MARKER_TONE = {
  project: { bar: "bg-amber-400", border: "border-amber-400/60", text: "text-amber-500" },
  cert: { bar: "bg-violet-400", border: "border-violet-400/60", text: "text-violet-500" },
} as const;
function MarkerCard({ event }: { event: Evt }) {
  const isProject = event.kind === "project";
  const tone = isProject ? MARKER_TONE.project : MARKER_TONE.cert;
  const Icon = isProject ? CraneTower : ShieldCheck;
  return (
    <div className={`flex h-full overflow-hidden rounded-md border bg-paper ${tone.border}`}>
      <span className={`w-1 shrink-0 ${tone.bar}`} aria-hidden />
      <div className="flex min-w-0 flex-1 items-center gap-1 px-1.5 py-1">
        <Icon className={`h-3 w-3 shrink-0 ${tone.text}`} />
        <span className="truncate text-[11px] font-medium text-ink">{event.title}</span>
      </div>
    </div>
  );
}

// Live target indicator (WEB-415) — the floating placeholder shown while a rail job is
// dragged over the time grid. RBC re-times this preview event to the hovered slot (snapped
// to 15 min) as the cursor moves, so we surface the exact START–END the drop will land on.
function PreviewCard({ event }: { event: Evt }) {
  return (
    <div className="flex h-full flex-col justify-center overflow-hidden rounded-md border border-dashed border-ink/60 bg-canvas/95 px-1.5 py-1 shadow-soft">
      <span className="text-[11px] font-semibold tabular-nums leading-tight text-ink">
        {fmtHM(event.start)} – {fmtHM(event.end)}
      </span>
      <span className="truncate text-[10px] text-muted">{event.title}</span>
    </div>
  );
}

function EventCard({ event }: { event: Evt }) {
  if (event.preview) return <PreviewCard event={event} />;
  if (event.kind !== "job" || !event.job) return <MarkerCard event={event} />;
  const j = event.job;
  // WEB-416 — a plain coloured status dot (grey / orange / green), no icon.
  const { kind, tint } = JOB_STATUS_META[j.status];
  const tone = statusTone(kind, tint);
  // Show START–END from the job's duration, not just the start (WEB-415).
  const time = event.allDay ? null : `${fmtHM(event.start)} – ${fmtHM(event.end)}`;
  return (
    <div
      className={`flex h-full overflow-hidden rounded-md border bg-paper ${
        event.conflict ? "border-amber-500 ring-1 ring-amber-400" : "border-line"
      }`}
    >
      {/* Per-engineer accent (WEB-205) */}
      <span className={`w-1 shrink-0 ${engineerColor(j.assignedTo)}`} aria-hidden />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 px-1.5 py-1">
        <div className="flex items-center gap-1">
          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${tone.dot}`} aria-hidden />
          {/* WEB-385 — label by the job's title; fall back to the customer only so a calendar
              block stays identifiable when untitled (never customer-as-title in the Jobs list). */}
          <span className="truncate text-[11px] font-medium text-ink">{j.jobSummary || j.customer}</span>
          {event.conflict ? <Warning className="ml-auto h-3 w-3 shrink-0 text-amber-500" /> : null}
        </div>
        <div className="flex items-center justify-between gap-1">
          {time ? <span className="truncate text-[10px] tabular-nums text-faint">{time}</span> : <span />}
          <EventMenu job={j} />
        </div>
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
      <p className="truncate text-[12px] font-medium text-ink">{j.jobSummary || j.customer}</p>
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
      <MenuButton className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium text-muted transition-colors hover:bg-ink/5 hover:text-ink data-[open]:bg-ink/5 data-[open]:text-ink">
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
            className="shrink-0 rounded-lg px-3 py-1.5 text-[12px] font-medium text-ink transition-colors hover:bg-ink/5"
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
  projectDeadlines = [],
  certReinspections = [],
}: {
  jobs: JobRow[];
  staff: StaffLite[];
  todayISO: string;
  feedToken: string | null;
  projectDeadlines?: ProjectDeadline[];
  certReinspections?: CertReinspection[];
}) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [view, setView] = useState<View>(Views.WEEK);
  // Phones: a week of seven columns is unreadable at this width — open on the day.
  useEffect(() => {
    if (window.matchMedia("(max-width: 767px)").matches) setView(Views.DAY);
  }, []);
  const [anchorISO, setAnchorISO] = useState(todayISO);

  // WEB-472 — the 7-column week grid is unusable on a phone (labels truncate, events
  // become slivers). Default to Day on small screens (matchMedia idiom, cf. ThemeToggle).
  // One-time on mount only: Week/Month stay reachable via the toggle, and desktop keeps Week.
  useEffect(() => {
    if (window.matchMedia("(max-width: 767px)").matches) setView(Views.DAY);
  }, []);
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
        out.push({ id: j.id, title: j.jobSummary || j.customer, start: d, end: d, allDay: true, conflict: false, kind: "job", job: j });
      } else {
        const s = localDateTime(p.dateISO, p.minutes);
        const e = new Date(s.getTime() + (j.estimatedDuration || 60) * 60000);
        out.push({ id: j.id, title: j.jobSummary || j.customer, start: s, end: e, allDay: false, conflict: false, kind: "job", job: j });
      }
    }
    // Double-booking detection (WEB-206) — flag overlapping timed jobs on the SAME engineer.
    const byEng = new Map<string, Evt[]>();
    for (const e of out) {
      if (e.allDay || !e.job?.assignedTo) continue;
      const arr = byEng.get(e.job.assignedTo);
      if (arr) arr.push(e);
      else byEng.set(e.job.assignedTo, [e]);
    }
    for (const list of byEng.values()) {
      list.sort((a, b) => a.start.getTime() - b.start.getTime());
      for (let i = 0; i < list.length; i++) {
        for (let k = i + 1; k < list.length; k++) {
          if (list[k].start.getTime() < list[i].end.getTime()) {
            list[i].conflict = true;
            list[k].conflict = true;
          } else break; // sorted by start → no later event can overlap i
        }
      }
    }
    return out;
  }, [visibleJobs]);
  const unscheduled = useMemo(() => visibleJobs.filter((j) => !j.scheduledAt), [visibleJobs]);

  // Read-only markers (WEB-354): project deadlines + cert re-inspection dates. All-day,
  // never engineer-filtered (they're account-level, not assigned), deep-link on click.
  const markers = useMemo<Evt[]>(() => {
    const out: Evt[] = [];
    for (const p of projectDeadlines) {
      const d = localDate(p.dueOn);
      out.push({ id: `proj-${p.id}`, title: p.name, start: d, end: d, allDay: true, conflict: false, kind: "project", href: `/dashboard/projects/${p.id}` });
    }
    for (const c of certReinspections) {
      const d = localDate(c.date);
      out.push({ id: `cert-${c.id}`, title: c.client, start: d, end: d, allDay: true, conflict: false, kind: "cert", href: `/dashboard/certificates/${c.id}` });
    }
    return out;
  }, [projectDeadlines, certReinspections]);
  const allEvents = useMemo(() => [...events, ...markers], [events, markers]);

  // Conflict warning banner (WEB-206) — shown when a drop/assign creates an overlap.
  const [warning, setWarning] = useState<string | null>(null);
  function warnIfClash(jobId: string, assignedTo: string | null, startMs: number, endMs: number) {
    if (!assignedTo) return;
    const clash = events.some(
      (e) => e.job?.id !== jobId && !e.allDay && e.job?.assignedTo === assignedTo && e.start.getTime() < endMs && e.end.getTime() > startMs,
    );
    if (clash) {
      const name = staff.find((m) => m.id === assignedTo)?.name ?? "This engineer";
      setWarning(`${name} may be double-booked at that time.`);
    }
  }

  function persist(id: string, value: string | null, mins?: number) {
    start(async () => {
      await updateJobMeta(id, mins != null ? { scheduledAt: value, estimatedDuration: mins } : { scheduledAt: value });
      router.refresh();
    });
  }
  const minutesBetween = (a: Date, b: Date) => Math.max(15, Math.round((b.getTime() - a.getTime()) / 60000));

  const onEventDrop: withDragAndDropProps<Evt>["onEventDrop"] = ({ event, start: s, end: e, isAllDay }) => {
    if (event.kind !== "job" || !event.job) return; // markers are read-only (WEB-354)
    setWarning(null);
    const st = new Date(s as Date);
    if (isAllDay) {
      persist(event.job.id, fmtDate(st));
      return;
    }
    const en = new Date(e as Date);
    persist(event.job.id, fmtDateTime(st), minutesBetween(st, en));
    warnIfClash(event.job.id, event.job.assignedTo, st.getTime(), en.getTime());
  };
  const onEventResize: withDragAndDropProps<Evt>["onEventResize"] = ({ event, start: s, end: e }) => {
    if (event.kind !== "job" || !event.job) return; // markers are read-only (WEB-354)
    setWarning(null);
    const st = new Date(s as Date);
    const en = new Date(e as Date);
    persist(event.job.id, fmtDateTime(st), minutesBetween(st, en));
    warnIfClash(event.job.id, event.job.assignedTo, st.getTime(), en.getTime());
  };
  const onDropFromOutside: withDragAndDropProps<Evt>["onDropFromOutside"] = ({ start: s, allDay }) => {
    setWarning(null);
    const j = draggedRef.current;
    draggedRef.current = null;
    if (!j) return;
    const st = new Date(s as Date);
    // A freshly-dropped lead defaults to a 60-min block (WEB-415) — drives the end time.
    const dur = j.estimatedDuration || 60;
    if (allDay) {
      persist(j.id, fmtDate(st), dur);
      return;
    }
    persist(j.id, fmtDateTime(st), dur);
    warnIfClash(j.id, j.assignedTo, st.getTime(), st.getTime() + dur * 60000);
  };
  // Quick-create on an empty slot (WEB-207) — month = all-day, else day+time(+drag range = duration).
  const onSelectSlot = ({ start: s, end: e }: { start: Date; end: Date }) => {
    const st = new Date(s);
    const allDay = view === Views.MONTH;
    const scheduledAt = allDay ? fmtDate(st) : fmtDateTime(st);
    const dur = allDay ? 60 : Math.max(30, minutesBetween(st, new Date(e)));
    start(async () => {
      const r = await quickCreateJob(scheduledAt, dur);
      if (r.jobId) router.push(`/dashboard/jobs/${r.jobId}`);
    });
  };

  const schedCtx: SchedCtxValue = {
    staff,
    dispatch: (jobId, staffId) =>
      start(async () => {
        setWarning(null);
        await reassignJob(jobId, staffId);
        const ev = events.find((x) => x.job?.id === jobId);
        if (ev && !ev.allDay) warnIfClash(jobId, staffId, ev.start.getTime(), ev.end.getTime());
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
    "group/tip relative flex h-7 w-7 items-center justify-center rounded-full text-muted transition-colors hover:bg-ink/5 hover:text-ink active:bg-ink/10";
  const segBtn = (active: boolean) =>
    `rounded-full px-3 py-1 text-[12px] font-medium capitalize transition-colors ${active ? "bg-ink/5 text-ink" : "text-muted hover:bg-ink/5 hover:text-ink"}`;
  const titleFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const title = view === Views.MONTH ? new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" }).format(anchor) : titleFmt.format(anchor);

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Phones: the date leads on its own line, then one row of controls. */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="order-first flex-1 text-[17px] font-semibold text-ink md:hidden">{title}</span>
        <button onClick={() => step(-1)} className={arrow} aria-label="Previous">
          <ChevronLeft className="h-4 w-4" />
          <Tip label="Previous" />
        </button>
        <button onClick={() => step(1)} className={arrow} aria-label="Next">
          <ChevronRight className="h-4 w-4" />
          <Tip label="Next" />
        </button>
        <button
          onClick={() => setAnchorISO(todayISO)}
          className="rounded-full px-3 py-1.5 text-[13px] font-medium text-ink transition-colors hover:bg-ink/5"
        >
          Today
        </button>
        <span className="ml-1 text-[13px] font-medium text-ink max-md:hidden">{title}</span>
        {busy ? <Loader2 className="h-4 w-4 animate-spin text-faint" /> : null}

        <div className="ml-auto flex flex-wrap items-center justify-end gap-2 max-md:ml-0 max-md:w-full max-md:justify-between">
          {feedToken ? <SubscribeMenu token={feedToken} /> : null}
          {staff.length > 0 ? (
            <Menu>
              <MenuButton className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium text-muted transition-colors hover:bg-ink/5 hover:text-ink data-[open]:bg-ink/5 data-[open]:text-ink">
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
          {/* WEB-472 — shrink-0 so the segmented toggle wraps as a whole unit on mobile
              instead of "Month" clipping off the right edge. */}
          <div className="inline-flex shrink-0 gap-0.5">
            {([Views.DAY, Views.WEEK, Views.MONTH] as View[]).map((v) => (
              <button key={v} onClick={() => setView(v)} className={segBtn(view === v)}>
                {v}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Conflict warning (WEB-206) */}
      {warning ? (
        <div className="mb-2 flex items-center gap-2 rounded-lg border border-amber-400/50 bg-amber-400/10 px-3 py-2 text-[12px] text-amber-700">
          <Warning className="h-4 w-4 shrink-0" />
          <span>{warning}</span>
          <button onClick={() => setWarning(null)} className="ml-auto text-amber-700/70 hover:text-amber-800" aria-label="Dismiss">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      {/* Engineer colour legend (WEB-205) — only with a team. Hidden on phones: each
          job already carries the engineer's initials, and the key cost two rows. */}
      {staff.length > 0 ? (
        <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 max-md:hidden">
          {staff.map((m) => (
            <span key={m.id} className="flex items-center gap-1.5 text-[11px] text-muted">
              <span className={`h-2.5 w-2.5 rounded-full ${engineerColor(m.id)}`} />
              {m.isSelf ? `${m.name} (you)` : m.name}
            </span>
          ))}
          <span className="flex items-center gap-1.5 text-[11px] text-faint">
            <span className="h-2.5 w-2.5 rounded-full bg-zinc-300" /> Unassigned
          </span>
        </div>
      ) : null}

      {/* Marker legend (WEB-354) — project deadlines + cert re-inspections. */}
      {markers.length > 0 ? (
        <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1">
          {projectDeadlines.length > 0 ? (
            <span className="flex items-center gap-1.5 text-[11px] text-muted">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Project deadline
            </span>
          ) : null}
          {certReinspections.length > 0 ? (
            <span className="flex items-center gap-1.5 text-[11px] text-muted">
              <span className="h-2.5 w-2.5 rounded-full bg-violet-400" /> Cert re-inspection
            </span>
          ) : null}
        </div>
      ) : null}

      <div className="flex min-h-0 flex-1 gap-3">
        <div className="min-h-0 min-w-0 flex-1">
          <SchedCtx.Provider value={schedCtx}>
            <DnDCalendar
              localizer={localizer}
              culture="en-GB"
              events={allEvents}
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
              step={15}
              timeslots={4}
              dayLayoutAlgorithm="no-overlap"
              resizable
              selectable
              onSelectSlot={onSelectSlot}
              draggableAccessor={(e: Evt) => e.kind === "job"}
              resizableAccessor={(e: Evt) => e.kind === "job"}
              onEventDrop={onEventDrop}
              onEventResize={onEventResize}
              onDropFromOutside={onDropFromOutside}
              dragFromOutsideItem={
                (() => {
                  const j = draggedRef.current;
                  if (!j) return null;
                  // Encode the default 60-min duration so RBC's live preview spans the real
                  // block and shows the exact snapped START–END target (WEB-415). RBC replaces
                  // `start` with the hovered slot and derives `end` from this duration.
                  const base = new Date(0);
                  return { id: j.id, title: j.jobSummary || j.customer, start: base, end: new Date(base.getTime() + (j.estimatedDuration || 60) * 60000), allDay: false, conflict: false, kind: "job", job: j, preview: true };
                }) as () => Evt
              }
              onSelectEvent={(e: Evt) =>
                router.push(e.kind === "job" && e.job ? `/dashboard/jobs/${e.job.id}` : e.href ?? "/dashboard/schedule")
              }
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
