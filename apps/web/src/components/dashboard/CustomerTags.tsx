"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { X, Plus } from "@/lib/icons";
import { LabelChip } from "./StatusBadge";
import { setContactTags } from "@/app/dashboard/customers/actions";

/**
 * Customer tags / segments (WEB-245). Add via input + Enter or a suggested chip,
 * remove by clicking a tag. Persists immediately; the list filters by these.
 * Simplicity first (founder, 9 Oct 2026): just the tags and a small "+ Add a tag" —
 * the box and the suggestions only show while adding.
 */
const SUGGESTED = ["Landlord", "Letting agent", "Property manager", "Commercial", "Domestic", "Repeat"];

export default function CustomerTags({ contactId, tags }: { contactId: string; tags: string[] }) {
  const router = useRouter();
  const [list, setList] = useState<string[]>(tags);
  const [draft, setDraft] = useState("");
  const [adding, setAdding] = useState(false);
  const [, start] = useTransition();

  function persist(next: string[]) {
    setList(next);
    start(async () => {
      await setContactTags(contactId, next);
      router.refresh();
    });
  }
  function add(v: string) {
    const t = v.trim();
    setDraft("");
    if (!t || list.includes(t)) return;
    persist([...list, t]);
  }

  const available = SUGGESTED.filter((s) => !list.includes(s));

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {list.map((t) => (
          <button
            key={t}
            onClick={() => persist(list.filter((x) => x !== t))}
            title="Remove tag"
            className="flex items-center gap-1 rounded-md border border-line px-1.5 py-0.5 transition-colors hover:bg-canvas"
          >
            <LabelChip name={t} size="sm" />
            <X className="h-3 w-3 text-faint" />
          </button>
        ))}
        {adding ? (
          <input
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add(draft);
              } else if (e.key === "Escape") {
                setDraft("");
                setAdding(false);
              }
            }}
            onBlur={() => {
              if (!draft.trim()) setAdding(false);
            }}
            placeholder={list.length ? "Add a tag…" : "Add a tag (e.g. Landlord)…"}
            className="h-[30px] min-w-[140px] flex-1 rounded-md border border-line bg-canvas px-2 text-[13px] text-ink outline-none focus:border-ink/40"
          />
        ) : (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className={`inline-flex items-center gap-1.5 rounded-full px-1.5 py-1 text-[13px] text-faint transition-colors hover:bg-ink/5 hover:text-ink ${
              list.length ? "" : "-ml-1.5"
            }`}
          >
            <Plus className="h-3.5 w-3.5" /> {list.length ? "Tag" : "Add a tag"}
          </button>
        )}
      </div>
      {adding && available.length ? (
        <div className="flex flex-wrap gap-1">
          {available.map((s) => (
            <button
              key={s}
              // Keep the box focused, so picking a suggestion doesn't close it first.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => add(s)}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[12px] text-faint transition-colors hover:bg-ink/5 hover:text-ink"
            >
              <Plus className="h-3 w-3" /> {s}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
