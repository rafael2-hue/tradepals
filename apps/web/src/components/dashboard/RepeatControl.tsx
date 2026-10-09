"use client";

import { useEffect, useState, useTransition } from "react";
import { Plus, RefreshCw } from "@/lib/icons";
import { Menu, MenuButton, MenuItems } from "./Menu";
import {
  DEFAULT_RECURRENCE,
  WEEKDAYS,
  formatRRule,
  parseRRule,
  summarizeRRule,
  type Freq,
  type Recurrence,
  type Weekday,
} from "@/lib/rrule";
import { getRecurrence, setRecurrence } from "@/app/dashboard/recurrence-actions";

/**
 * "Repeat" control for a job or project (WEB-208) — one shared mechanism. Renders
 * as the value side of a Properties Row (the parent supplies the "Repeat" label).
 * Self-contained: it fetches its own RRULE and persists via best-effort server
 * actions, so it never depends on (or breaks) the record page's main query while
 * migration 080 is unapplied. Builds an RFC-5545 RRULE; no external RRULE lib.
 */

const TRIGGER =
  "flex max-w-full items-center gap-1.5 rounded-md px-1.5 py-0.5 text-[13px] text-ink transition-colors hover:bg-canvas data-[open]:bg-canvas disabled:opacity-50";
const FIELD = "rounded-md border border-line bg-canvas px-2 py-1 text-[13px] text-ink outline-none focus:border-ink/40";
const FREQS: { code: Freq; label: string }[] = [
  { code: "DAILY", label: "day" },
  { code: "WEEKLY", label: "week" },
  { code: "MONTHLY", label: "month" },
];

export default function RepeatControl({ entity, id }: { entity: "job" | "project"; id: string }) {
  const [pending, start] = useTransition();
  const [rule, setRule] = useState<string | null>(null);
  const [draft, setDraft] = useState<Recurrence>(DEFAULT_RECURRENCE);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getRecurrence(entity, id)
      .then(({ rule }) => {
        if (cancelled) return;
        setRule(rule);
        setDraft(parseRRule(rule) ?? DEFAULT_RECURRENCE);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [entity, id]);

  function persist(next: Recurrence | null) {
    const s = next ? formatRRule(next) : null;
    setRule(s);
    if (next) setDraft(next);
    setErr(null);
    start(async () => {
      const r = await setRecurrence(entity, id, s);
      if (r.error) setErr(r.error);
    });
  }
  const update = (patch: Partial<Recurrence>) => persist({ ...draft, ...patch });

  function toggleDay(code: Weekday) {
    const has = draft.byday.includes(code);
    const byday = has ? draft.byday.filter((d) => d !== code) : [...draft.byday, code];
    // Keep BYDAY in week order for a stable, readable rule.
    byday.sort((a, b) => WEEKDAYS.findIndex((w) => w.code === a) - WEEKDAYS.findIndex((w) => w.code === b));
    update({ byday });
  }

  return (
    <Menu>
      <MenuButton className={TRIGGER} disabled={pending}>
        {rule ? (
          <span className="flex items-center gap-1.5">
            <RefreshCw className="h-3.5 w-3.5 shrink-0 text-faint" />
            <span className="truncate">{summarizeRRule(rule)}</span>
          </span>
        ) : (
          <span className="flex items-center gap-1.5 text-faint">
            <Plus className="h-3.5 w-3.5 shrink-0" />
            Add repeat
          </span>
        )}
      </MenuButton>
      <MenuItems align="start" width={270} closeOnClick={false} className="p-3">
        {!rule ? (
          <button
            onClick={() => persist(DEFAULT_RECURRENCE)}
            className="w-full rounded-lg bg-primary px-3 py-2 text-[13px] font-medium text-white hover:bg-primary-hover"
          >
            Turn on repeat
          </button>
        ) : (
          <div className="space-y-3">
            {/* Frequency + interval */}
            <div className="flex items-center gap-2 text-[13px] text-muted">
              <span className="text-faint">Every</span>
              <input
                type="number"
                min={1}
                value={draft.interval}
                onChange={(e) => update({ interval: Math.max(1, Number(e.target.value) || 1) })}
                className={`${FIELD} w-14`}
              />
              <select
                value={draft.freq}
                onChange={(e) => update({ freq: e.target.value as Freq })}
                className={FIELD}
              >
                {FREQS.map((f) => (
                  <option key={f.code} value={f.code}>
                    {draft.interval > 1 ? `${f.label}s` : f.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Weekly → which days */}
            {draft.freq === "WEEKLY" ? (
              <div className="flex flex-wrap gap-1">
                {WEEKDAYS.map((w) => {
                  const on = draft.byday.includes(w.code);
                  return (
                    <button
                      key={w.code}
                      onClick={() => toggleDay(w.code)}
                      className={`h-7 w-9 rounded-md text-[12px] font-medium transition-colors ${
                        on ? "bg-ink text-paper" : "border border-line bg-canvas text-muted hover:text-ink"
                      }`}
                    >
                      {w.short}
                    </button>
                  );
                })}
              </div>
            ) : null}

            {/* Ends */}
            <div className="space-y-1.5">
              <p className="text-[11px] text-faint">Ends</p>
              <label className="flex items-center gap-2 text-[13px] text-muted">
                <input
                  type="radio"
                  name={`end-${id}`}
                  checked={draft.end.kind === "never"}
                  onChange={() => update({ end: { kind: "never" } })}
                  className="accent-ink"
                />
                Never
              </label>
              <label className="flex items-center gap-2 text-[13px] text-muted">
                <input
                  type="radio"
                  name={`end-${id}`}
                  checked={draft.end.kind === "count"}
                  onChange={() => update({ end: { kind: "count", count: draft.end.kind === "count" ? draft.end.count : 10 } })}
                  className="accent-ink"
                />
                After
                <input
                  type="number"
                  min={1}
                  disabled={draft.end.kind !== "count"}
                  value={draft.end.kind === "count" ? draft.end.count : 10}
                  onChange={(e) => update({ end: { kind: "count", count: Math.max(1, Number(e.target.value) || 1) } })}
                  className={`${FIELD} w-14 disabled:opacity-40`}
                />
                times
              </label>
              <label className="flex items-center gap-2 text-[13px] text-muted">
                <input
                  type="radio"
                  name={`end-${id}`}
                  checked={draft.end.kind === "until"}
                  onChange={() =>
                    update({ end: { kind: "until", until: draft.end.kind === "until" ? draft.end.until : "" } })
                  }
                  className="accent-ink"
                />
                On
                <input
                  type="date"
                  disabled={draft.end.kind !== "until"}
                  value={draft.end.kind === "until" ? draft.end.until : ""}
                  onChange={(e) => update({ end: { kind: "until", until: e.target.value } })}
                  className={`${FIELD} disabled:opacity-40`}
                />
              </label>
            </div>

            <button
              onClick={() => persist(null)}
              className="w-full rounded-lg px-2.5 py-1.5 text-left text-[13px] text-muted hover:bg-canvas hover:text-ink"
            >
              Remove repeat
            </button>
          </div>
        )}
        {err ? <p className="mt-2 text-[12px] text-amber-700">{err}</p> : null}
      </MenuItems>
    </Menu>
  );
}
