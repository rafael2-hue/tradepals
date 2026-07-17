"use client";

import { useEffect, useState } from "react";
import { Mic, Square, Loader2 } from "@/lib/icons";
import { useMicRecorder, type AudioCapture } from "@/lib/useMicRecorder";
import { toast } from "@/lib/toast";

/**
 * Shared chrome for the Job detail's create-quote / create-invoice overlays (WEB-446).
 * Both overlays are the same shape — fields on the paper surface, then a footer with
 * EXACTLY two controls: the bare voice-fill mic and the single send action. No Create,
 * no Save, no Cancel (the × in the overlay header closes).
 */
export const FIELD_LABEL = "mb-1 block text-[12px] font-medium text-faint";
export const FIELD =
  "h-[38px] w-full rounded-lg border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-brand-400 focus:bg-paper disabled:opacity-60";
export const TEXTAREA =
  "w-full resize-y rounded-lg border border-line bg-canvas px-3 py-2 text-[13px] text-ink outline-none focus:border-brand-400 focus:bg-paper disabled:opacity-60";
export const ADD_LINE =
  "mt-2 inline-flex items-center gap-1.5 text-[13px] font-medium text-muted transition-colors hover:text-ink disabled:opacity-50";

/**
 * The voice-fill mic — a BARE icon: no fill, border or shadow at rest, just a subtle
 * grey highlight on hover at the shared near-square radius (#8). One tap records, the
 * next stops and hands the audio straight to the tool's AI autofill (no separate
 * "Autofill" press — the whole point is speak → the document fills itself).
 *
 * Recording is red (never blue — blue is money-only, #2). Deliberately NOT built on
 * <ToolAssistProvider>: that renders its own 2–3 button header cluster, and this
 * footer is specified as exactly two controls.
 */
export function VoiceFillMic({
  label,
  onAudio,
  disabled = false,
}: {
  label: string;
  /** Run the tool's AI autofill with the captured audio. Resolves when the fields are filled. */
  onAudio: (audio: AudioCapture) => Promise<void>;
  disabled?: boolean;
}) {
  const mic = useMicRecorder();
  const [busy, setBusy] = useState(false);

  async function toggle() {
    if (busy) return;
    if (mic.recording) {
      const audio = await mic.stop();
      if (!audio) {
        toast.error("No audio captured — try again, or type it in.");
        return;
      }
      setBusy(true);
      try {
        await onAudio(audio);
      } finally {
        setBusy(false);
      }
      return;
    }
    if (!mic.supported) {
      toast.error("Voice capture isn't supported in this browser.");
      return;
    }
    await mic.start();
  }

  // useMicRecorder surfaces a blocked/unsupported mic as a message rather than throwing;
  // relay it once per occurrence (never toast from render — that fires on every pass).
  useEffect(() => {
    if (mic.error) toast.error(mic.error);
  }, [mic.error]);

  const title = busy ? "Filling from your voice…" : mic.recording ? "Stop and fill" : label;

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={disabled || busy}
      title={title}
      aria-label={title}
      aria-pressed={mic.recording}
      className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition-colors hover:bg-canvas disabled:opacity-60 ${
        mic.recording ? "text-red-600" : "text-ink"
      }`}
    >
      {busy ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={2} />
      ) : mic.recording ? (
        <Square className="h-3.5 w-3.5 fill-current" strokeWidth={2} />
      ) : (
        <Mic className="h-3.5 w-3.5" strokeWidth={2} />
      )}
    </button>
  );
}

/** The overlay footer: the bare mic + the one send action. Nothing else. */
export function OverlayFooter({ children }: { children: React.ReactNode }) {
  return <div className="flex items-center justify-end gap-2 border-t border-line px-5 py-3">{children}</div>;
}

export function gbp(n: number): string {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(n);
}
