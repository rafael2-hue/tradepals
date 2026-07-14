"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "@/lib/icons";

// WEB-304 — keep pence: "£12.50" must not re-render as "£13" after a save
// (the truncation read as "the field rejected my decimal"). Whole pounds
// still show clean ("£450", not "£450.00").
const gbp = (n: number) =>
  new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(n);

/**
 * Click-to-edit field (WEB-212) — Linear-style inline edit in place. Click the value
 * to edit; Enter (single-line) or blur saves, Escape cancels, ⌘/Ctrl-Enter saves a
 * textarea. Empty shows the placeholder. `onSave` is the (server) action; the field
 * refreshes the route once it resolves. Persists nothing if the value is unchanged.
 */
export function InlineField({
  value,
  placeholder,
  onSave,
  multiline = false,
  inputType = "text",
  money = false,
  className = "",
  inputClassName = "",
  addIcon = true,
  id,
  display,
}: {
  value: string;
  placeholder: string;
  onSave: (v: string) => Promise<unknown>;
  multiline?: boolean;
  inputType?: string;
  money?: boolean;
  className?: string;
  inputClassName?: string;
  addIcon?: boolean;
  id?: string;
  // WEB-426 — what to SHOW when not editing (e.g. a formatted date) while the input
  // still edits the raw `value` (e.g. YYYY-MM-DD for a date picker). Defaults to `value`.
  display?: string;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [pending, start] = useTransition();

  function cancel() {
    setEditing(false);
    setDraft(value);
  }
  function commit() {
    setEditing(false);
    let out = draft.trim();
    // WEB-304 — same comma rules as AmountInput: a lone "," with 1-2 trailing
    // digits is a decimal ("12,50"); otherwise commas are thousands ("1,250").
    if (money && out.includes(",")) {
      const lone = out.indexOf(",") === out.lastIndexOf(",");
      if (lone && !out.includes(".") && /,\d{1,2}$/.test(out)) out = out.replace(",", ".");
      else out = out.replace(/,/g, "");
    }
    if (out === value.trim()) return;
    start(async () => {
      await onSave(out);
      router.refresh();
    });
  }

  const inputCls = `w-full rounded-md border border-line bg-canvas px-2 py-1 text-[13px] text-ink outline-none focus:border-ink/40 ${inputClassName}`;
  if (editing) {
    return multiline ? (
      <textarea
        autoFocus
        rows={3}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Escape") cancel();
          if ((e.metaKey || e.ctrlKey) && e.key === "Enter") commit();
        }}
        className={`${inputCls} resize-y`}
      />
    ) : (
      <input
        autoFocus
        type={money ? "text" : inputType}
        inputMode={money ? "decimal" : undefined}
        value={draft}
        onChange={(e) => setDraft(money ? e.target.value.replace(/[^0-9.,]/g, "") : e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
          if (e.key === "Escape") cancel();
        }}
        className={inputCls}
      />
    );
  }
  return (
    <button
      type="button"
      id={id}
      onClick={() => {
        setDraft(value);
        setEditing(true);
      }}
      className={`rounded-md px-1 py-0.5 text-left transition-colors hover:bg-canvas ${pending ? "opacity-50" : ""} ${className}`}
    >
      {value ? (
        money ? gbp(Number(String(value).replace(/,/g, "")) || 0) : (display ?? value)
      ) : addIcon ? (
        // Match the Properties "+ Add …" affordance (WEB-217).
        <span className="flex items-center gap-1.5 text-faint">
          <Plus className="h-3.5 w-3.5 shrink-0" />
          {placeholder}
        </span>
      ) : (
        <span className="text-faint">{placeholder}</span>
      )}
    </button>
  );
}
