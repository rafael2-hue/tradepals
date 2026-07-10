"use client";

import { useEffect, useState, useTransition } from "react";
import { Mic, Square, Plus, Loader2 } from "@/lib/icons";
import { useMicRecorder } from "@/lib/useMicRecorder";
import { parseMaterials, type ParsedPart } from "@/app/dashboard/quotes/actions";

/**
 * Materials-by-voice (WEB-299) — say or type the parts used ("two double sockets,
 * 20m of 2.5 T&E, one 32A RCBO"); the AI returns priced line items which the parent
 * appends to the quote's materials or the invoice's lines. Not a standalone tool —
 * it lives inside the quote + invoice builders.
 */
export default function VoiceMaterials({
  onAdd,
  hideMic = false,
}: {
  onAdd: (items: ParsedPart[]) => void;
  /** Hide the inline mic when voice/scan lives in the page header (WEB-369). */
  hideMic?: boolean;
}) {
  const mic = useMicRecorder();
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  // mic.supported reads browser-only APIs (Web Speech / MediaRecorder), so it's
  // false during SSR and true after mount — gate on a client flag so the server
  // and first client render agree and React doesn't throw a hydration mismatch.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  function run(input: { text?: string; audioBase64?: string; audioMime?: string }) {
    setError(null);
    start(async () => {
      const res = await parseMaterials(input);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      onAdd(res.items);
      setText("");
    });
  }

  async function toggleMic() {
    if (mic.recording) {
      const audio = await mic.stop();
      if (audio) run({ audioBase64: audio.base64, audioMime: audio.mime });
    } else {
      setError(null);
      mic.start();
    }
  }

  const busy = pending;

  return (
    <div className="rounded-xl border border-line bg-canvas p-2.5">
      <div className="flex items-center gap-2">
        {mounted && !hideMic && mic.supported ? (
          <button
            type="button"
            onClick={toggleMic}
            disabled={busy}
            aria-label={mic.recording ? "Stop and add" : "Add parts by voice"}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full shadow-button disabled:opacity-50 ${
              mic.recording ? "bg-red-600 text-white" : "border border-line bg-paper text-ink hover:bg-canvas"
            }`}
          >
            {mic.recording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
        ) : null}
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && text.trim() && !busy) {
              e.preventDefault();
              run({ text });
            }
          }}
          placeholder={
            mic.recording
              ? "Listening… tap the square to add"
              : hideMic
                ? "Type parts: 2 double sockets, 20m 2.5 T&E"
                : "…or type: 2 double sockets, 20m 2.5 T&E"
          }
          className="h-9 flex-1 rounded-lg border border-line bg-paper px-2.5 text-[13px] text-ink outline-none focus:border-ink/40"
        />
        <button
          type="button"
          onClick={() => text.trim() && run({ text })}
          disabled={busy || !text.trim()}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-ink px-3 text-[13px] font-medium text-paper hover:bg-ink-700 disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          Add parts
        </button>
      </div>
      {error ? <p className="mt-1.5 px-1 text-[12px] text-red-600">{error}</p> : mic.error ? (
        <p className="mt-1.5 px-1 text-[12px] text-red-600">{mic.error}</p>
      ) : (
        <p className="mt-1.5 px-1 text-[11px] text-faint">
          {hideMic
            ? "Type the parts, or use Record voice / Scan-photo at the top-right — added as priced lines you can edit."
            : "Speak the parts and prices — the AI adds them as priced line items you can edit."}
        </p>
      )}
    </div>
  );
}
