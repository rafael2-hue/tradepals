import { createClient } from "@supabase/supabase-js";
import { createEvents, type EventAttributes } from "ics";

/**
 * Personal-calendar iCal feed (WEB-202). A user subscribes Google / Apple / Outlook to
 * `/api/schedule/<calendar_token>.ics`; we return their scheduled jobs as iCalendar.
 * Unauthenticated by design (calendar apps carry no session) — the secret token IS the
 * auth, resolved via the `schedule_feed` SECURITY DEFINER function. Rotating the token
 * (Reset link) revokes old URLs.
 */
export const dynamic = "force-dynamic";

type FeedRow = { job_id: string; title: string; sched: string; duration: number; location: string | null };

function parseSched(s: string): { y: number; m: number; d: number; minutes: number | null } | null {
  if (!s) return null;
  const [y, m, d] = s.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return null;
  const t = s.length > 10 && s[10] === "T" ? s.slice(11, 16) : null;
  const minutes = t ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)) : null;
  return { y, m, d, minutes };
}

const EMPTY = "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//tradepals//schedule//EN\r\nEND:VCALENDAR\r\n";
function calendar(body: string): Response {
  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="tradepals-schedule.ics"',
      "Cache-Control": "public, max-age=300",
    },
  });
}

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const t = token.replace(/\.ics$/i, "");
  if (!/^[0-9a-f-]{36}$/i.test(t)) return new Response("Not found", { status: 404 });

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false },
  });
  const { data, error } = await supabase.rpc("schedule_feed", { p_token: t });
  if (error) return new Response("Feed unavailable", { status: 500 });

  const events: EventAttributes[] = [];
  for (const r of (data ?? []) as FeedRow[]) {
    const p = parseSched(r.sched);
    if (!p) continue;
    const common = {
      title: r.title || "Job",
      location: r.location || undefined,
      uid: `${r.job_id}@tradepals`,
      productId: "tradepals/schedule",
      calName: "TradePals Schedule",
    };
    if (p.minutes == null) {
      events.push({ ...common, start: [p.y, p.m, p.d], duration: { days: 1 } });
    } else {
      events.push({
        ...common,
        start: [p.y, p.m, p.d, Math.floor(p.minutes / 60), p.minutes % 60],
        startInputType: "local",
        duration: { minutes: r.duration || 60 },
      });
    }
  }

  if (events.length === 0) return calendar(EMPTY);

  const { error: icsErr, value } = createEvents(events);
  if (icsErr || !value) return calendar(EMPTY);

  // Subscription niceties — refresh hint for the calendar clients.
  const body = value.replace("VERSION:2.0", "VERSION:2.0\r\nREFRESH-INTERVAL;VALUE=DURATION:PT1H\r\nX-PUBLISHED-TTL:PT1H");
  return calendar(body);
}
