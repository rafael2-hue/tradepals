"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { Plus } from "@/lib/icons";

// The Mapbox SearchBox is a browser web-component — load it client-only.
const AddressAutocomplete = dynamic(() => import("@/components/AddressAutocomplete"), { ssr: false });

type Selection = { address: string; lat: number | null; lng: number | null };

/**
 * Click-to-edit address field for the job detail (WEB-215). Editing opens the
 * Mapbox address search; picking from the dropdown saves with coordinates.
 *
 * WEB-308 — a free-typed address commits too (Enter or the Save button), with
 * null coords: requiring a dropdown pick meant "type address → click away"
 * silently saved nothing, the top address-loss report. Callers clear stale
 * coords on a typed save; the server-side geocode backfill (BackfillJobGeo)
 * fills them in from the text later. Escape / Cancel closes without saving.
 */
export default function AddressField({
  value,
  placeholder = "Add an address",
  onSave,
  className,
}: {
  value: string;
  placeholder?: string;
  onSave: (selection: Selection) => Promise<{ error: string | null } | void>;
  className?: string;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => setDraft(value), [value]);

  // Escape cancels without saving; Enter saves the typed draft (WEB-308).
  // (No outside-click close — it would swallow clicks on the Mapbox
  // suggestion list and break selection.)
  useEffect(() => {
    if (!editing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") cancel();
      if (e.key === "Enter") commitTyped();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing, draft, pending]);

  function cancel() {
    setDraft(value);
    setError(null);
    setEditing(false);
  }

  // Save whatever is typed, without coords (a dropdown pick still wins the
  // race: once a save is pending, further commits are ignored).
  function commitTyped() {
    const typed = draft.trim();
    if (!typed || typed === value.trim()) return;
    commit({ address: typed, lat: null, lng: null });
  }

  function commit(sel: Selection) {
    if (pending) return;
    setError(null);
    start(async () => {
      const res = await onSave(sel);
      // A failed write keeps the field open + shows the error — never silently
      // close on a 0-row / RLS failure, which reads as "it asked me again" (WEB-308).
      if (res && res.error) {
        setError(res.error);
        return;
      }
      // refresh() pulls the newly-saved value back in — revalidatePath alone
      // doesn't reliably update this client field (mirrors InlineField).
      router.refresh();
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
        <span className={`text-[11px] ${error ? "text-red-600" : "text-faint"}`}>
          {pending ? "Saving…" : error ? error : "Pick from the list — or press Enter to save what you typed."}
        </span>
        {!pending ? (
          <>
            <button type="button" onClick={commitTyped} className="text-[11px] font-medium text-muted hover:text-ink">
              Save
            </button>
            <button type="button" onClick={cancel} className="text-[11px] font-medium text-muted hover:text-ink">
              Cancel
            </button>
          </>
        ) : null}
      </div>
    </div>
  );
}
