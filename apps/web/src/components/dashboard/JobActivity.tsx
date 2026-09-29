"use client";

import { useState } from "react";
import type { JobEvent } from "@/lib/jobs-types";

// Green = money/done, blue = quote/invoice, red = failure, neutral otherwise.
function eventTone(type: string): string {
  if (/(paid|payout|payment_succeeded|completed|accepted)/.test(type)) return "bg-green-500";
  if (/(invoice|quote)/.test(type)) return "bg-brand-500";
  if (/(failed|refund)/.test(type)) return "bg-red-500";
  return "bg-faint";
}

const PREVIEW = 3;

/**
 * Format an event timestamp deterministically so SSR and the client produce
 * byte-identical text (no hydration mismatch). toLocaleString varies by ICU
 * version ("17:24" vs "at 17:24") and by runtime timezone, so we pin the tz to
 * Europe/London and assemble the parts ourselves.
 */
function formatEventTime(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(iso));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("day")} ${get("month")} at ${get("hour")}:${get("minute")}`;
}

/**
 * Activity timeline body (WEB-67) — rendered inside a CollapsibleCard (WEB-77).
 * Collapsed to the latest few events with a show-more toggle.
 */
export default function JobActivity({ events }: { events: JobEvent[] }) {
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? events : events.slice(0, PREVIEW);

  if (events.length === 0) {
    return <p className="text-[13px] text-faint">No activity yet.</p>;
  }

  return (
    <>
      <ol className="space-y-4">
        {shown.map((e) => (
          <li key={e.id} className="flex gap-3">
            <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${eventTone(e.type)}`} />
            <div className="min-w-0">
              <p className="text-[13px] font-medium text-ink">{e.title}</p>
              {e.body ? <p className="text-[13px] text-muted">{e.body}</p> : null}
              <p className="mt-0.5 text-[12px] text-faint">{formatEventTime(e.occurredAt)}</p>
            </div>
          </li>
        ))}
      </ol>
      {events.length > PREVIEW ? (
        <button
          onClick={() => setExpanded((v) => !v)}
          className="mt-4 text-[13px] font-medium text-brand-600 hover:underline"
        >
          {expanded ? "Show less" : `Show ${events.length - PREVIEW} more`}
        </button>
      ) : null}
    </>
  );
}
