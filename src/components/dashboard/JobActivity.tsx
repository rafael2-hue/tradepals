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
 * Activity timeline (WEB-67) — collapsed to the latest few events with a
 * show-more toggle, so a long history doesn't dominate the page.
 */
export default function JobActivity({ events }: { events: JobEvent[] }) {
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? events : events.slice(0, PREVIEW);

  return (
    <section className="mt-5 rounded-[22px] border border-line bg-paper p-5 shadow-soft">
      <h2 className="text-[15px] font-semibold text-ink">Activity</h2>
      {events.length === 0 ? (
        <p className="mt-3 text-[14px] text-faint">No activity yet.</p>
      ) : (
        <>
          <ol className="mt-4 space-y-4">
            {shown.map((e) => (
              <li key={e.id} className="flex gap-3">
                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${eventTone(e.type)}`} />
                <div className="min-w-0">
                  <p className="text-[14px] font-medium text-ink">{e.title}</p>
                  {e.body ? <p className="text-[13px] text-muted">{e.body}</p> : null}
                  <p className="mt-0.5 text-[12px] text-faint">
                    {new Date(e.occurredAt).toLocaleString("en-GB", {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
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
      )}
    </section>
  );
}
