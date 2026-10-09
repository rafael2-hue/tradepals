"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Mic, Sparkles, ScanLine } from "@/lib/icons";
import { useMicRecorder } from "@/lib/useMicRecorder";
import { RecordingPill } from "./RecordingPill";

/**
 * Universal tool-interaction control (WEB-369). The founder's "Emergency Lighting
 * Test" pattern, generalised into the shared PageHeader cluster for every typing
 * tool:
 *   [🎤 Record voice]     — capture + HOLD a spoken note
 *   [✨ Autofill with AI] — send the held audio (or the tool's typed text) to Gemini
 *   [📷 Scan / Photo]     — capture an image and autofill from it (camera=true only)
 *
 * The provider owns the mic (useMicRecorder) + busy/status; the tool's editor owns
 * turning the AI result into its fields/table by registering a per-tool autofill via
 * useRegisterToolAssist(). Autofill/voice/camera never use blue — blue is money-only
 * (CLAUDE.md #2/#13); the recording state is red.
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
  held: boolean;
  busy: boolean;
  status: { ok: boolean; text: string } | null;
  toggleRecord: () => void;
  autofill: () => void;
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

export function ToolAssistProvider({ children }: { children: ReactNode }) {
  const mic = useMicRecorder();
  const regRef = useRef<Registration>(null);
  const [active, setActive] = useState(false);
  const [camera, setCamera] = useState(false);
  const [heldAudio, setHeldAudio] = useState<{ base64: string; mime: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  const register = useCallback((r: Registration) => {
    regRef.current = r;
    setActive(!!r);
    setCamera(!!r?.camera);
  }, []);

  const run = useCallback(async (input: ToolAssistInput) => {
    const reg = regRef.current;
    if (!reg) return;
    setBusy(true);
    setStatus(null);
    try {
      const res = await reg.autofill(input);
      setStatus(res.ok ? { ok: true, text: "Filled — review below." } : { ok: false, text: res.error || "Couldn't autofill." });
    } catch (e) {
      setStatus({ ok: false, text: e instanceof Error ? e.message : "Autofill failed." });
    }
    setBusy(false);
  }, []);

  const toggleRecord = useCallback(async () => {
    if (mic.recording) {
      const audio = await mic.stop();
      if (audio) {
        setHeldAudio(audio);
        setStatus({ ok: true, text: "Voice captured — tap Autofill." });
      } else {
        setStatus({ ok: false, text: "No audio captured — try again or type it." });
      }
    } else {
      setStatus(null);
      setHeldAudio(null);
      mic.start();
    }
  }, [mic]);

  const autofill = useCallback(async () => {
    const input: ToolAssistInput = heldAudio ? { audioBase64: heldAudio.base64, audioMime: heldAudio.mime } : {};
    await run(input);
    setHeldAudio(null);
  }, [heldAudio, run]);

  const scan = useCallback(
    async (file: File) => {
      const { base64, mime } = await fileToBase64(file);
      await run({ imageBase64: base64, imageMime: mime });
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
        held: !!heldAudio,
        busy,
        status: mic.error ? { ok: false, text: mic.error } : status,
        toggleRecord,
        autofill,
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

const PILL =
  "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md px-3 text-[12px] font-medium transition-colors disabled:opacity-60";

/** The header cluster: Record voice · Autofill with AI · (Scan/Photo). Renders
 *  nothing until a tool registers (e.g. Tests before a test type is picked).
 *  `showLabels` keeps the words on small screens too (a phone form that puts the
 *  cluster in its body rather than the header), with the status on its own line. */
export function ToolAssistButtons({ showLabels = false }: { showLabels?: boolean } = {}) {
  const a = useToolAssistCtx();
  const fileRef = useRef<HTMLInputElement>(null);
  if (!a.active) return null;
  const label = showLabels ? "" : "hidden sm:inline";

  return (
    <div className={showLabels ? "flex flex-wrap items-center gap-2" : "flex items-center gap-2"}>
      {a.status ? (
        <span
          className={`${showLabels ? "order-last w-full" : "hidden max-w-[220px] lg:inline"} truncate text-[12px] ${a.status.ok ? "text-faint" : "text-red-600"}`}
        >
          {a.busy ? "Thinking…" : a.status.text}
        </span>
      ) : null}

      {a.micSupported ? (
        a.recording ? (
          // Recording → the button becomes a black pill with the live mic waveform.
          <RecordingPill stream={a.micStream} onClick={a.toggleRecord} title="Stop recording" />
        ) : (
          <button
            type="button"
            onClick={a.toggleRecord}
            disabled={a.busy}
            title="Record voice"
            aria-label="Record voice"
            className={`${PILL} text-muted hover:bg-ink/5 hover:text-ink`}
          >
            <Mic className="h-3.5 w-3.5" />
            <span className={label}>Record voice</span>
          </button>
        )
      ) : null}

      {a.busy ? (
        // Processing → the animated dots inside the black pill, not a spinner.
        <RecordingPill stream={null} processing title="Filling from your voice…" />
      ) : (
        <button
          type="button"
          onClick={a.autofill}
          disabled={a.recording}
          title="Autofill with AI"
          aria-label="Autofill with AI"
          className={`${PILL} text-muted hover:bg-ink/5 hover:text-ink`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span className={label}>Autofill with AI</span>
          {a.held ? <span className="h-1.5 w-1.5 rounded-full bg-ink" aria-hidden /> : null}
        </button>
      )}

      {a.camera ? (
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
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={a.busy || a.recording}
            title="Scan or photograph"
            aria-label="Scan or photograph"
            className={`${PILL} text-muted hover:bg-ink/5 hover:text-ink`}
          >
            <ScanLine className="h-3.5 w-3.5" />
            <span className={label}>Scan / Photo</span>
          </button>
        </>
      ) : null}
    </div>
  );
}
