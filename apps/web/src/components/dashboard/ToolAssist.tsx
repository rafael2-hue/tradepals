"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Mic, ScanLine } from "@/lib/icons";
import { useMicRecorder } from "@/lib/useMicRecorder";
import { toast } from "@/lib/toast";
import { RecordingPill } from "./RecordingPill";
import Tip from "./Tip";

/**
 * One-tap voice fill (founder, 10 Oct 2026 — replaces the two-step Record voice +
 * Autofill with AI of WEB-369). The shared header control on every tool, the quote and
 * the invoice:
 *   [🎤] tap to record, tap again to stop — what you said fills the page straight away
 *   [📷] photograph the thing (camera=true only) — it fills straight away too
 * Just the icons (round, grey on hover, their names on hover — rule #13). While it
 * records, the mic becomes the black pill with the live waveform; while it fills, the
 * same pill with the dots. Outcomes go through the toasts (rule #18). Never blue.
 *
 * The provider owns the mic (useMicRecorder) + busy state; the tool's editor owns
 * turning the AI result into its fields by registering a per-tool autofill via
 * useRegisterToolAssist().
 */
export type ToolAssistInput = {
  audioBase64?: string;
  audioMime?: string;
  imageBase64?: string;
  imageMime?: string;
};

export type ToolAssistResult = { ok: boolean; error?: string };
export type ToolAssistFn = (input: ToolAssistInput) => Promise<ToolAssistResult>;

type Registration = { autofill: ToolAssistFn; camera: boolean } | null;

type Ctx = {
  register: (r: Registration) => void;
  active: boolean;
  camera: boolean;
  recording: boolean;
  micSupported: boolean;
  micStream: MediaStream | null;
  busy: boolean;
  toggleRecord: () => void;
  scan: (file: File) => void;
};

const ToolAssistCtx = createContext<Ctx | null>(null);

async function fileToBase64(file: File): Promise<{ base64: string; mime: string }> {
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return { base64: btoa(bin), mime: file.type || "image/jpeg" };
}

/** A long recording can pass the Server Action's 4 MB body cap — say so kindly. */
function failText(e: unknown): string {
  const msg = e instanceof Error ? e.message : "";
  return /body exceeded|413|too large|payload/i.test(msg)
    ? "That was too long to send in one go. Try a shorter recording."
    : "Couldn't fill it in. Try again.";
}

export function ToolAssistProvider({ children }: { children: ReactNode }) {
  const mic = useMicRecorder();
  const regRef = useRef<Registration>(null);
  const [active, setActive] = useState(false);
  const [camera, setCamera] = useState(false);
  const [busy, setBusy] = useState(false);

  const register = useCallback((r: Registration) => {
    regRef.current = r;
    setActive(!!r);
    setCamera(!!r?.camera);
  }, []);

  // A blocked or missing mic is reported by the recorder as a message.
  useEffect(() => {
    if (mic.error) toast.error(mic.error);
  }, [mic.error]);

  const run = useCallback(async (input: ToolAssistInput, done: string) => {
    const reg = regRef.current;
    if (!reg) return;
    setBusy(true);
    try {
      const res = await reg.autofill(input);
      if (res.ok) toast.success(done);
      else toast.error(res.error || "Couldn't fill it in. Try again.");
    } catch (e) {
      toast.error(failText(e));
    }
    setBusy(false);
  }, []);

  // Tap: record. Tap again: stop, and fill in from what was said — no second button.
  const toggleRecord = useCallback(async () => {
    if (mic.recording) {
      const audio = await mic.stop();
      if (!audio) {
        toast.error("No sound came through. Try again.");
        return;
      }
      await run({ audioBase64: audio.base64, audioMime: audio.mime }, "Filled in from your voice. Check it over.");
    } else {
      mic.start();
    }
  }, [mic, run]);

  const scan = useCallback(
    async (file: File) => {
      const { base64, mime } = await fileToBase64(file);
      await run({ imageBase64: base64, imageMime: mime }, "Filled in from your photo. Check it over.");
    },
    [run],
  );

  return (
    <ToolAssistCtx.Provider
      value={{
        register,
        active,
        camera,
        recording: mic.recording,
        micSupported: mic.supported,
        micStream: mic.stream,
        busy,
        toggleRecord,
        scan,
      }}
    >
      {children}
    </ToolAssistCtx.Provider>
  );
}

function useToolAssistCtx() {
  const c = useContext(ToolAssistCtx);
  if (!c) throw new Error("<ToolAssistButtons> must be used inside <ToolAssistProvider>");
  return c;
}

/**
 * The tool's editor registers its per-tool autofill (and whether a physical artifact
 * makes a camera useful). The handler is kept in a ref so it always sees the tool's
 * live state without re-registering on every keystroke.
 */
export function useRegisterToolAssist(autofill: ToolAssistFn, opts: { camera?: boolean } = {}) {
  const ctx = useContext(ToolAssistCtx);
  const fnRef = useRef(autofill);
  fnRef.current = autofill;
  const camera = !!opts.camera;
  useEffect(() => {
    if (!ctx) return;
    ctx.register({ autofill: (input) => fnRef.current(input), camera });
    return () => ctx.register(null);
  }, [ctx, camera]);
}

const ICON_BTN =
  "group/tip relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink transition-colors hover:bg-ink/5 active:bg-ink/10 disabled:opacity-50 lg:h-8 lg:w-8 lg:text-muted lg:hover:text-ink";

/** The mic (and, where a photo helps, the camera) for the page header. Renders nothing
 *  until a tool registers (e.g. Tests before a test type is picked). */
export function ToolAssistButtons() {
  const a = useToolAssistCtx();
  const fileRef = useRef<HTMLInputElement>(null);
  if (!a.active) return null;

  return (
    <div className="flex items-center gap-1">
      {a.busy ? (
        // Filling → the animated dots inside the black pill.
        <RecordingPill stream={null} processing title="Filling it in…" />
      ) : a.recording ? (
        // Recording → the live waveform; tap it to stop and fill in.
        <RecordingPill stream={a.micStream} onClick={a.toggleRecord} title="Tap to stop and fill in" />
      ) : a.micSupported ? (
        <button type="button" onClick={a.toggleRecord} aria-label="Fill in by voice" className={ICON_BTN}>
          <Mic className="h-[18px] w-[18px] lg:h-4 lg:w-4" />
          <Tip label="Fill in by voice" align="end" />
        </button>
      ) : null}

      {a.camera && !a.recording && !a.busy ? (
        <>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) a.scan(f);
            }}
            className="hidden"
          />
          <button type="button" onClick={() => fileRef.current?.click()} aria-label="Fill in from a photo" className={ICON_BTN}>
            <ScanLine className="h-[18px] w-[18px] lg:h-4 lg:w-4" />
            <Tip label="Fill in from a photo" align="end" />
          </button>
        </>
      ) : null}
    </div>
  );
}
