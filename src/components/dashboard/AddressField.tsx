"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import dynamic from "next/dynamic";
import { Plus } from "@/lib/icons";

// The Mapbox SearchBox is a browser web-component — load it client-only.
const AddressAutocomplete = dynamic(() => import("@/components/AddressAutocomplete"), { ssr: false });

type Selection = { address: string; lat: number; lng: number };

/**
 * Click-to-edit address field for the job detail (WEB-215). Editing opens the
 * Mapbox address search; a value is saved **only when picked from the dropdown**
 * (so it always carries coordinates) — a free-typed value that isn't selected
 * never commits. Escape / Cancel closes without saving.
 */
export default function AddressField({
  value,
  placeholder = "Add an address",
  onSave,
  className,
}: {
  value: string;
  placeholder?: string;
  onSave: (selection: Selection) => Promise<void>;
  className?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [pending, start] = useTransition();
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => setDraft(value), [value]);

  // Escape cancels without saving. (No outside-click close — it would swallow
  // clicks on the Mapbox suggestion list and break selection.)
  useEffect(() => {
    if (!editing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") cancel();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [editing]);

  function cancel() {
    setDraft(value);
    setEditing(false);
  }

  function commit(sel: Selection) {
    start(async () => {
      await onSave(sel);
      setEditing(false);
    });
  }

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => {
          setDraft(value);
          setEditing(true);
        }}
        className={className ?? "-ml-1 rounded px-1 text-left text-[13px] text-muted hover:bg-canvas hover:text-ink"}
      >
        {value || (
          // Match the Properties / InlineField "+ Add …" affordance (WEB-217).
          <span className="flex items-center gap-1.5 text-faint">
            <Plus className="h-3.5 w-3.5 shrink-0" />
            {placeholder}
          </span>
        )}
      </button>
    );
  }

  return (
    <div ref={wrapRef} className="relative">
      <AddressAutocomplete
        value={draft}
        onChange={setDraft}
        onSelect={commit}
        placeholder="Search an address…"
        className="h-[34px] w-full rounded-lg border border-line bg-paper px-2.5 text-[13px] text-ink outline-none focus:border-ink/40"
      />
      <div className="mt-1 flex items-center gap-2 px-0.5">
        <span className="text-[11px] text-faint">
          {pending ? "Saving…" : "Pick an address from the list to save it."}
        </span>
        {!pending ? (
          <button type="button" onClick={cancel} className="text-[11px] font-medium text-muted hover:text-ink">
            Cancel
          </button>
        ) : null}
      </div>
    </div>
  );
}
