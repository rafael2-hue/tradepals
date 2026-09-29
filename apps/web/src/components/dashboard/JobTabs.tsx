"use client";

import { useState } from "react";
import { JOB_TABS, useJobTabs, type JobTab } from "./JobTabsContext";

/**
 * Job-detail tabbed view (WEB-425). Replaces the previous visual-only tab strip
 * on the job record. Each panel is server-rendered on the page and passed in as a
 * node prop; this client shell just tracks which one is shown. Overview is the
 * default. Design tokens mirror docs/site-mockup/one-pager/15-job-detail.html
 * (.tabs / .tab): a hairline underline strip, onyx active tab, muted rest.
 *
 * WEB-441 — the active tab is shared via <JobTabsContext> so the right-panel
 * previews can jump straight to the Quote/Invoice tab; falls back to local state
 * when rendered without a provider.
 */
const TABS = JOB_TABS;
type Tab = JobTab;

export default function JobTabs({
  overview,
  quote,
  invoice,
  certificate,
  parts,
  photos,
  notes,
  activity,
}: {
  overview: React.ReactNode;
  quote: React.ReactNode;
  invoice: React.ReactNode;
  certificate: React.ReactNode;
  parts: React.ReactNode;
  photos: React.ReactNode;
  notes: React.ReactNode;
  activity: React.ReactNode;
}) {
  const ctx = useJobTabs();
  const [localActive, setLocalActive] = useState<Tab>("Overview");
  const active = ctx?.active ?? localActive;
  const setActive = ctx?.setActive ?? setLocalActive;
  const panels: Record<Tab, React.ReactNode> = {
    Overview: overview,
    Quote: quote,
    Invoice: invoice,
    Certificate: certificate,
    Parts: parts,
    Photos: photos,
    Notes: notes,
    Activity: activity,
  };

  return (
    <div>
      <div role="tablist" aria-label="Job sections" className="flex gap-0.5 overflow-x-auto border-b border-line">
        {TABS.map((t) => {
          const on = active === t;
          return (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setActive(t)}
              className={`-mb-px shrink-0 border-b-2 px-3 py-[7px] text-[13px] font-medium transition-colors ${
                on ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink"
              }`}
            >
              {t}
            </button>
          );
        })}
      </div>
      <div className="mt-5 pb-6">{panels[active]}</div>
    </div>
  );
}
