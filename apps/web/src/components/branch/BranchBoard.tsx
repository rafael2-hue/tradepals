"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, Loader2 } from "@/lib/icons";
import {
  loadBoard,
  setOrderStatus,
  type BoardData,
  type BoardOrder,
  type Signup,
  type UpcomingJob,
} from "@/app/branch/[token]/actions";
import { ORDER_STATUS, agoLabel, collectLabel, itemLine } from "@/lib/branch-orders";
import { toast } from "@/lib/toast";

/**
 * The branch's board (founder, 14 Oct 2026) — a page left open on the counter
 * computer. New orders chime until someone taps Got it; then Ready (or Part missing,
 * with what and when) and Collected. Every tap reaches the electrician. Beside the
 * orders: the jobs the branch's electricians have started, with their parts, so they
 * can be ready before anyone asks. It refreshes itself every 15 seconds.
 */

const POLL_MS = 15_000;
const CHIME_EVERY_MS = 30_000;
const LATE_MS = 15 * 60 * 1000;
const SOUND_KEY = "tp.board.sound";

const BIG = "inline-flex h-11 items-center justify-center gap-2 rounded-lg px-5 text-[15px] font-semibold transition-colors disabled:opacity-50";
const PRIMARY = `${BIG} bg-primary text-white hover:bg-primary-hover`;
const UTILITY = `${BIG} text-ink hover:bg-ink/5`;

const ORDER_RANK: Record<string, number> = { sent: 0, missing: 1, seen: 2, ready: 3, collected: 4, cancelled: 5 };

/** Two short tones — no audio file to load. */
function chime(ctx: AudioContext) {
  const t = ctx.currentTime;
  [0, 0.22].forEach((offset, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = i ? 1046.5 : 784;
    gain.gain.setValueAtTime(0.0001, t + offset);
    gain.gain.exponentialRampToValueAtTime(0.35, t + offset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.2);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t + offset);
    osc.stop(t + offset + 0.22);
  });
}

function remember(on: boolean) {
  try {
    localStorage.setItem(SOUND_KEY, on ? "1" : "0");
  } catch {
    /* private window: sound just needs turning on again next time */
  }
}

export default function BranchBoard({ token, initial, renderedAt }: { token: string; initial: BoardData; renderedAt: number }) {
  const [data, setData] = useState(initial);
  // The server's clock first, so the browser's first render matches the page it was
  // sent ("Waiting 21 min", "Today 09:30"); then the real time, kept fresh by each poll.
  const [now, setNow] = useState(renderedAt);
  useEffect(() => setNow(Date.now()), []);
  const [offline, setOffline] = useState(false);
  const [tab, setTab] = useState<"orders" | "upcoming">("orders");
  const [sound, setSound] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  const soundOn = useRef(false);
  const stopAutoSound = useRef<(() => void) | null>(null);

  const refresh = useCallback(async () => {
    try {
      const d = await loadBoard(token);
      if (d) setData(d);
      setOffline(false);
    } catch {
      setOffline(true);
    }
    setNow(Date.now());
  }, [token]);

  useEffect(() => {
    const t = window.setInterval(refresh, POLL_MS);
    const onFocus = () => void refresh();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(t);
      window.removeEventListener("focus", onFocus);
    };
  }, [refresh]);

  const enableSound = useCallback(() => {
    if (soundOn.current) return;
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audio.current = audio.current ?? new Ctx();
      void audio.current.resume();
      chime(audio.current);
      soundOn.current = true;
      setSound(true);
      remember(true);
    } catch {
      toast.error("This computer can't play sound. Keep an eye on the board instead.");
    }
  }, []);

  // Browsers only play sound after a tap. If it was on last time, the first tap
  // anywhere on the board turns it back on (the sound button handles its own taps).
  useEffect(() => {
    let wanted = false;
    try {
      wanted = localStorage.getItem(SOUND_KEY) === "1";
    } catch {
      /* private window */
    }
    if (!wanted) return;
    const onTap = (e: PointerEvent) => {
      if ((e.target as Element | null)?.closest?.("[data-sound-toggle]")) return;
      stop();
      enableSound();
    };
    const stop = () => {
      window.removeEventListener("pointerdown", onTap);
      stopAutoSound.current = null;
    };
    window.addEventListener("pointerdown", onTap);
    stopAutoSound.current = stop;
    return stop;
  }, [enableSound]);

  function toggleSound() {
    stopAutoSound.current?.();
    if (!sound) return enableSound();
    soundOn.current = false;
    setSound(false);
    remember(false);
  }

  const unseen = data.orders.filter((o) => o.status === "sent").length;
  const lastUnseen = useRef(unseen);
  // Chime when a new order lands, then every 30 seconds until each one has a Got it.
  useEffect(() => {
    const grew = unseen > lastUnseen.current;
    lastUnseen.current = unseen;
    if (!sound || !unseen || !audio.current) return;
    if (grew) chime(audio.current);
    const t = window.setInterval(() => audio.current && chime(audio.current), CHIME_EVERY_MS);
    return () => window.clearInterval(t);
  }, [sound, unseen]);

  const open = data.orders
    .filter((o) => o.status !== "collected" && o.status !== "cancelled")
    .sort((a, b) => ORDER_RANK[a.status] - ORDER_RANK[b.status] || Date.parse(a.created_at) - Date.parse(b.created_at));
  const done = data.orders.filter((o) => o.status === "collected" || o.status === "cancelled");

  const replace = (o: BoardOrder) => setData((d) => ({ ...d, orders: d.orders.map((x) => (x.id === o.id ? { ...x, ...o } : x)) }));

  return (
    <div className="min-h-screen bg-canvas">
      <header className="sticky top-0 z-10 border-b border-line bg-paper">
        <div className="flex items-center gap-3 px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <p className="text-[12px] text-faint">TradePals board</p>
            <h1 className="truncate text-[19px] font-semibold tracking-[-0.01em] text-ink">{data.branch.name}</h1>
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            {unseen ? <span className="rounded-md bg-red-600 px-2.5 py-1 text-[13px] font-semibold text-white">{unseen} new</span> : null}
            {offline ? <span className="text-[12px] text-red-600">Offline, retrying</span> : null}
            <button
              type="button"
              data-sound-toggle
              onClick={toggleSound}
              aria-pressed={sound}
              className={`${UTILITY} h-9 px-3 text-[13px] ${sound ? "" : "text-red-600"}`}
            >
              <Bell className="h-4 w-4" /> {sound ? "Sound on" : "Turn sound on"}
            </button>
          </div>
        </div>
        <div className="flex gap-1 px-4 pb-2 sm:px-6 lg:hidden">
          {[
            { key: "orders" as const, label: `Orders${open.length ? ` · ${open.length}` : ""}` },
            { key: "upcoming" as const, label: `Jobs coming up${data.upcoming.length ? ` · ${data.upcoming.length}` : ""}` },
          ].map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`h-8 rounded-md px-3 text-[13px] font-medium transition-colors ${
                tab === t.key ? "bg-ink/5 text-ink" : "text-muted hover:bg-ink/5 hover:text-ink"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      <main className="grid gap-6 px-4 py-5 sm:px-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section className={tab === "orders" ? "" : "max-lg:hidden"} aria-label="Orders">
          <h2 className="mb-3 hidden text-[13px] font-semibold text-ink lg:block">Orders</h2>
          {open.length ? (
            <div className="grid gap-3 xl:grid-cols-2">
              {open.map((o) => (
                <OrderCard key={o.id} token={token} order={o} now={now} onChange={replace} onStale={refresh} />
              ))}
            </div>
          ) : (
            <p className="rounded-lg border border-dashed border-line px-4 py-10 text-center text-[14px] text-muted">
              No orders waiting. They appear here the moment an electrician sends one.
            </p>
          )}
          {done.length ? (
            <div className="mt-8">
              <h3 className="mb-2 text-[12px] font-medium text-faint">Done</h3>
              <ul className="space-y-1">
                {done.map((o) => (
                  <li key={o.id} className="flex flex-wrap items-baseline gap-x-3 text-[13px] text-muted">
                    <span className="font-semibold text-ink">{o.ref}</span>
                    <span>{o.contact?.business || o.contact?.name || "An electrician"}</span>
                    <span>
                      {o.status === "collected"
                        ? `Collected ${agoLabel(o.collected_at, new Date(now)).toLowerCase()}`
                        : "Cancelled by the electrician"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>

        <section className={tab === "upcoming" ? "" : "max-lg:hidden"} aria-label="Jobs coming up">
          <Scores staff={data.branch.staff} signups={data.signups} />
          <h2 className="mb-3 hidden text-[13px] font-semibold text-ink lg:block">Jobs coming up</h2>
          {data.upcoming.length ? (
            <ul className="space-y-3">
              {data.upcoming.map((j) => (
                <UpcomingCard key={j.job_id} job={j} now={now} />
              ))}
            </ul>
          ) : (
            <p className="rounded-lg border border-dashed border-line px-4 py-10 text-center text-[14px] text-muted">
              Jobs your electricians start will show here, with their parts.
            </p>
          )}
        </section>
      </main>

      <p className="px-4 pb-6 text-[12px] text-faint sm:px-6">Keep this page open on the counter. It updates by itself.</p>
    </div>
  );
}

function OrderCard({
  token,
  order: o,
  now,
  onChange,
  onStale,
}: {
  token: string;
  order: BoardOrder;
  now: number;
  onChange: (o: BoardOrder) => void;
  onStale: () => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [missingOpen, setMissingOpen] = useState(false);
  const [missing, setMissing] = useState(o.branch_note ?? "");
  const waiting = now - Date.parse(o.created_at);
  const late = o.status === "sent" && waiting > LATE_MS;
  const who = o.contact?.business || o.contact?.name || "An electrician";
  const contactLine = [o.contact?.phone, o.contact?.trade_account ? `Account ${o.contact.trade_account}` : ""].filter(Boolean).join(" · ");

  async function go(status: "seen" | "ready" | "missing" | "collected", note?: string) {
    if (busy) return;
    setBusy(status);
    try {
      const r = await setOrderStatus(token, o.id, status, note);
      if (r.ok) {
        onChange(r.order);
        setMissingOpen(false);
      } else {
        toast.error(r.error);
        onStale();
      }
    } catch {
      toast.error("Couldn't reach TradePals. Check the internet and try again.");
    } finally {
      setBusy(null);
    }
  }

  const spin = (s: string) => (busy === s ? <Loader2 className="h-4 w-4 animate-spin" /> : null);
  const tone =
    o.status === "sent" ? "text-red-600" : o.status === "ready" ? "text-emerald-600" : o.status === "missing" ? "text-amber-600" : "text-muted";

  return (
    <article className={`rounded-lg border bg-paper p-4 ${o.status === "sent" ? "border-ink" : "border-line"}`} aria-label={`Order ${o.ref}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[24px] font-semibold leading-none tracking-[-0.01em] text-ink">{o.ref}</p>
          <p className="mt-1.5 text-[15px] font-medium text-ink">
            Collect {collectLabel(o.collect_at, new Date(now)).replace(/^(Today|Tomorrow|As soon)/, (m) => m.toLowerCase())}
          </p>
        </div>
        <div className="text-right">
          <p className={`text-[13px] font-semibold ${tone}`}>{o.status === "sent" ? "New" : ORDER_STATUS[o.status].label}</p>
          <p className={`text-[12px] ${late ? "font-semibold text-red-600" : "text-faint"}`}>
            {late ? `Waiting ${Math.round(waiting / 60000)} min` : agoLabel(o.created_at, new Date(now))}
          </p>
        </div>
      </div>

      <p className="mt-3 text-[14px] text-ink">
        <span className="font-medium">{who}</span>
        {o.contact?.business && o.contact?.name ? <span className="text-muted"> · {o.contact.name}</span> : null}
      </p>
      {contactLine ? <p className="text-[13px] text-muted">{contactLine}</p> : null}

      <ul className="mt-3 space-y-1 border-t border-line pt-3 text-[15px] text-ink">
        {o.items.map((i, x) => (
          <li key={x}>{itemLine(i)}</li>
        ))}
      </ul>
      {o.note ? <p className="mt-3 rounded-md bg-canvas px-3 py-2 text-[13px] text-ink">{o.note}</p> : null}
      {o.status === "missing" && o.branch_note && !missingOpen ? (
        <p className="mt-3 text-[13px] font-medium text-amber-700">Missing: {o.branch_note}</p>
      ) : null}

      {missingOpen ? (
        <div className="mt-3 space-y-2">
          <input
            autoFocus
            value={missing}
            onChange={(e) => setMissing(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && missing.trim() && go("missing", missing)}
            maxLength={300}
            placeholder="What's missing, and when it'll be in"
            aria-label="What's missing"
            className="h-11 w-full rounded-lg border border-line bg-canvas px-3 text-[15px] text-ink outline-none focus:border-ink/40 focus:bg-paper"
          />
          <div className="flex gap-2">
            <button type="button" onClick={() => go("missing", missing)} disabled={!!busy || !missing.trim()} className={PRIMARY}>
              {spin("missing")} Tell them
            </button>
            <button type="button" onClick={() => setMissingOpen(false)} disabled={!!busy} className={UTILITY}>
              Back
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap gap-2">
          {o.status === "sent" ? (
            <button type="button" onClick={() => go("seen")} disabled={!!busy} className={PRIMARY}>
              {spin("seen")} Got it
            </button>
          ) : null}
          {o.status === "seen" || o.status === "missing" ? (
            <>
              <button type="button" onClick={() => go("ready")} disabled={!!busy} className={PRIMARY}>
                {spin("ready")} Ready
              </button>
              <button type="button" onClick={() => setMissingOpen(true)} disabled={!!busy} className={UTILITY}>
                {o.status === "missing" ? "Change what's missing" : "Part missing"}
              </button>
            </>
          ) : null}
          {o.status === "ready" ? (
            <button type="button" onClick={() => go("collected")} disabled={!!busy} className={UTILITY}>
              {spin("collected")} Collected
            </button>
          ) : null}
        </div>
      )}
    </article>
  );
}

/** The counter team's scores this month: electricians each person signed up, and how
 *  many of them have ordered. Everyone on the team shows, even on nought. */
function Scores({ staff, signups }: { staff: string[]; signups: Signup[] }) {
  const rows = [
    ...staff.map((name) => signups.find((s) => s.name === name) ?? { name, joined: 0, ordered: 0 }),
    ...signups.filter((s) => s.name && !staff.includes(s.name)),
  ].sort((a, b) => b.ordered - a.ordered || b.joined - a.joined || a.name.localeCompare(b.name));
  const unnamed = signups.find((s) => !s.name);
  if (!rows.length && !unnamed) return null;
  return (
    <div className="mb-6">
      <h2 className="mb-3 text-[13px] font-semibold text-ink">Sign-ups this month</h2>
      <ul className="space-y-1 rounded-lg border border-line bg-paper p-4">
        {rows.map((r) => (
          <li key={r.name} className="flex items-baseline justify-between gap-3 text-[14px]">
            <span className="truncate text-ink">{r.name}</span>
            <span className="shrink-0 text-[13px] text-muted">
              {r.joined} joined · {r.ordered} ordered
            </span>
          </li>
        ))}
        {unnamed ? (
          <li className="flex items-baseline justify-between gap-3 text-[13px] text-faint">
            <span>No one named</span>
            <span className="shrink-0">
              {unnamed.joined} joined · {unnamed.ordered} ordered
            </span>
          </li>
        ) : null}
      </ul>
    </div>
  );
}

function UpcomingCard({ job, now }: { job: UpcomingJob; now: number }) {
  const shown = job.parts.slice(0, 8);
  return (
    <li className="rounded-lg border border-line bg-paper p-4">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-[13px] font-medium text-muted">{job.when ? collectLabel(job.when, new Date(now)) : "Started"}</p>
        {job.ordered ? <span className="text-[12px] font-semibold text-emerald-600">Ordered</span> : null}
      </div>
      <p className="mt-1 text-[15px] font-semibold text-ink">{job.title}</p>
      <p className="text-[13px] text-muted">{job.business}</p>
      {shown.length ? (
        <ul className="mt-2 space-y-0.5 text-[13px] text-ink">
          {shown.map((p, i) => (
            <li key={i}>{itemLine(p)}</li>
          ))}
          {job.parts.length > shown.length ? <li className="text-faint">+{job.parts.length - shown.length} more</li> : null}
        </ul>
      ) : (
        <p className="mt-2 text-[13px] text-faint">No parts list yet</p>
      )}
    </li>
  );
}
