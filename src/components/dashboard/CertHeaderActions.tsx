"use client";

import { useRef, useState } from "react";
import { Mic, Square, Image as ImageIcon, Download, Loader2 } from "@/lib/icons";
import { useMicRecorder, type AudioCapture } from "@/lib/useMicRecorder";
import { toast } from "@/lib/toast";

/**
 * The certificate editor's header action cluster (WEB-428) — EXACTLY four actions,
 * portaled into the pinned PageHeader via <HeaderSlot>:
 *
 *   1. Autofill with AI   — record voice → transcribe → fill the boxes (one button;
 *                           the old standalone "Record voice" is merged in here).
 *   2. Photo Capture w/AI — take as many equipment photos as you want → AI reads the
 *                           cert's table titles + images and fills the tables.
 *   3. Save certificate   — persist (keeps status In progress). Onyx primary.
 *   4. Download           — opens the rendered certificate in a NEW TAB (WEB-434); the
 *                           user saves it from the browser. No auto print dialog. Every
 *                           cert type.
 *
 * Styling (recorded in Design.md): the two AI actions are **text-only** — no pill, no
 * fill — styled to sit natively among the header controls: **fully neutral** medium text
 * like the other header actions (grey → hover ink), and the icons inherit that same muted
 * text colour — no violet, no accent at all (WEB-430 — dropped both the old violet→indigo
 * gradient label AND the violet icon tint, which stuck out). Save is the onyx primary;
 * Download is a white utility button (WEB-461 — blue is money-only, so it can't be blue).
 * Near-square radius (#8).
 */

export type AssistResult = { ok: boolean; error?: string };

// Filled output actions (Save / Download) — near-square, not a pill.
const BTN =
  "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md px-3 text-[12px] font-medium shadow-button transition-colors disabled:opacity-60";
const SAVE_BTN = `${BTN} bg-ink text-paper hover:bg-ink-700`;
const DOWNLOAD_BTN = `${BTN} bg-paper text-ink hover:bg-canvas`;
// AI actions (WEB-430) — no fill, no pill: fully neutral medium text that matches the
// other header actions, plus a subtle hover. Icons inherit the muted text colour — no
// violet, no accent.
const AI_BTN =
  "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2 text-[12px] font-medium text-muted transition-colors hover:bg-canvas hover:text-ink disabled:opacity-60";

async function fileToBase64(file: File): Promise<{ base64: string; mime: string }> {
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return { base64: btoa(bin), mime: file.type || "image/jpeg" };
}

export default function CertHeaderActions({
  certId,
  onAudio,
  onImages,
  onSave,
  onPersist,
  saving,
}: {
  certId: string;
  onAudio: (audio: AudioCapture) => Promise<AssistResult>;
  onImages: (images: { base64: string; mime: string }[]) => Promise<AssistResult>;
  onSave: () => void;
  /** Persist the current editor state and resolve — used to save-before-download so the
   *  PDF (which renders from the saved row) reflects exactly what's on screen. */
  onPersist: () => Promise<{ error: string | null }>;
  saving: boolean;
}) {
  const mic = useMicRecorder();
  const [busy, setBusy] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // 1 · Autofill with AI — one button records, and on the second press stops + fills.
  async function toggleAutofill() {
    if (mic.recording) {
      const audio = await mic.stop();
      if (!audio) {
        toast.error("No audio captured — try again, or type the details.");
        return;
      }
      setBusy(true);
      try {
        const res = await onAudio(audio);
        if (res.ok) toast.success("Filled from your voice — review below.");
        else toast.error(res.error || "Couldn't autofill.");
      } catch (e) {
        // A very long recording can still exceed the Server Action body cap — show a
        // friendly hint instead of Next's runtime error overlay ("Body exceeded 4mb").
        const msg = e instanceof Error ? e.message : "";
        toast.error(
          /body exceeded|413|too large|payload/i.test(msg)
            ? "That recording was too long to send in one go — record a shorter clip or type the details."
            : "Couldn't autofill — try again, or type the details.",
        );
      } finally {
        setBusy(false);
      }
    } else {
      if (!mic.supported) {
        toast.error("Voice capture isn't supported in this browser.");
        return;
      }
      mic.start();
    }
  }

  // 2 · Photo Capture with AI — many photos in one go, read together.
  async function onPhotos(files: FileList) {
    const list = Array.from(files);
    if (!list.length) return;
    setBusy(true);
    try {
      const images = await Promise.all(list.map(fileToBase64));
      const res = await onImages(images);
      if (res.ok) toast.success(`Read ${images.length} photo${images.length === 1 ? "" : "s"} — review below.`);
      else toast.error(res.error || "Couldn't read the photos.");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      toast.error(
        /body exceeded|413|too large|payload/i.test(msg)
          ? "Those photos were too large to send together — try fewer or smaller photos."
          : "Couldn't read the photos — try again.",
      );
    }
    setBusy(false);
  }

  // 4 · Download (WEB-434) — SAVE the current form first, THEN open a genuine
  // `application/pdf` in a new tab. The PDF route renders from the saved row, so without a
  // save-first the download reflected the last-saved (often empty) state, not what's on
  // screen (the "PDF didn't fill in" bug). The blank tab is opened synchronously inside the
  // click gesture so it isn't popup-blocked; we point it at the PDF once the save resolves.
  async function download() {
    if (downloading) return;
    const win = window.open("", "_blank");
    if (win) {
      win.document.write(
        "<!doctype html><title>Preparing…</title><body style='margin:0;font:14px -apple-system,system-ui,sans-serif;color:#555;display:flex;align-items:center;justify-content:center;height:100vh'>Preparing your certificate…</body>",
      );
    }
    setDownloading(true);
    const { error } = await onPersist();
    setDownloading(false);
    if (error) {
      toast.error(error);
      win?.close();
      return;
    }
    const url = `/pdf/certificate/${certId}/pdf`;
    if (win) win.location.href = url;
    else window.open(url, "_blank", "noopener,noreferrer"); // fallback if the tab was blocked
  }

  const working = busy || saving || downloading;

  return (
    <div className="flex items-center gap-2">
      {mic.recording ? (
        <span className="hidden text-[12px] text-red-600 lg:inline">Recording… tap to stop &amp; fill</span>
      ) : busy ? (
        <span className="hidden text-[12px] text-faint lg:inline">Thinking…</span>
      ) : null}

      {/* 1 · Autofill with AI */}
      <button
        type="button"
        onClick={toggleAutofill}
        disabled={busy}
        title="Autofill with AI — record your voice and let AI fill the boxes"
        aria-label="Autofill with AI"
        className={mic.recording ? `${AI_BTN} text-red-600` : AI_BTN}
      >
        {mic.recording ? (
          <Square className="h-3.5 w-3.5" />
        ) : busy ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Mic className="h-3.5 w-3.5" />
        )}
        <span className="hidden sm:inline">
          {mic.recording ? "Stop & fill" : "Autofill with AI"}
        </span>
      </button>

      {/* 2 · Photo Capture with AI */}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        capture="environment"
        multiple
        onChange={(e) => {
          const files = e.target.files;
          e.target.value = "";
          if (files) onPhotos(files);
        }}
        className="hidden"
      />
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        disabled={working || mic.recording}
        title="Photo Capture with AI — snap equipment photos and let AI fill the tables"
        aria-label="Photo Capture with AI"
        className={AI_BTN}
      >
        <ImageIcon className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Photo Capture with AI</span>
      </button>

      {/* 3 · Save certificate */}
      <button
        type="button"
        onClick={onSave}
        disabled={working || mic.recording}
        title="Save certificate"
        aria-label="Save certificate"
        className={SAVE_BTN}
      >
        {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null} Save certificate
      </button>

      {/* 4 · Download certificate (saves first, then opens the PDF) */}
      <button
        type="button"
        onClick={download}
        disabled={mic.recording || working}
        title="Download certificate as PDF"
        aria-label="Download certificate"
        className={DOWNLOAD_BTN}
      >
        {downloading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}{" "}
        {downloading ? "Preparing…" : "Download"}
      </button>
    </div>
  );
}
