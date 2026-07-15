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
 *   4. Download           — DIRECTLY downloads the PDF (hidden-iframe print-to-PDF),
 *                           never opening the preview tab. On every cert type.
 *
 * Styling (founder override of CLAUDE.md #2/#13 for cert actions — recorded in
 * Design.md): the two AI actions wear a tasteful violet→indigo gradient; Download is
 * a distinct highlighted blue (the primary output); Save stays onyx.
 */

export type AssistResult = { ok: boolean; error?: string };

const PILL =
  "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-3 text-[12px] font-medium shadow-button transition-colors disabled:opacity-60";
const AI_PILL = `${PILL} bg-gradient-to-r from-violet-600 to-indigo-600 text-white hover:from-violet-500 hover:to-indigo-500`;
const SAVE_PILL = `${PILL} bg-ink text-paper hover:bg-ink-700`;
const DOWNLOAD_PILL = `${PILL} bg-brand-500 text-white hover:bg-brand-600`;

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
  saving,
}: {
  certId: string;
  onAudio: (audio: AudioCapture) => Promise<AssistResult>;
  onImages: (images: { base64: string; mime: string }[]) => Promise<AssistResult>;
  onSave: () => void;
  saving: boolean;
}) {
  const mic = useMicRecorder();
  const [busy, setBusy] = useState(false);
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
      const res = await onAudio(audio);
      setBusy(false);
      if (res.ok) toast.success("Filled from your voice — review below.");
      else toast.error(res.error || "Couldn't autofill.");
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
    } catch {
      toast.error("Couldn't read the photos — try again.");
    }
    setBusy(false);
  }

  // 4 · Download — hidden-iframe print-to-PDF so a file is saved without a preview tab.
  function download() {
    toast.info("Preparing your certificate…");
    const iframe = document.createElement("iframe");
    iframe.setAttribute("aria-hidden", "true");
    iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;";
    iframe.src = `/pdf/certificate/${certId}`;
    iframe.onload = () => {
      // Give the print styles a beat to apply, then invoke the iframe's own print.
      window.setTimeout(() => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } catch {
          toast.error("Couldn't open the download — try again.");
        }
      }, 500);
    };
    document.body.appendChild(iframe);
    window.setTimeout(() => iframe.remove(), 60_000);
  }

  const working = busy || saving;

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
        className={mic.recording ? `${PILL} bg-red-50 text-red-700` : AI_PILL}
      >
        {mic.recording ? (
          <Square className="h-3.5 w-3.5" />
        ) : busy ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Mic className="h-3.5 w-3.5" />
        )}
        <span className="hidden sm:inline">{mic.recording ? "Stop & fill" : "Autofill with AI"}</span>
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
        className={AI_PILL}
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
        className={SAVE_PILL}
      >
        {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null} Save certificate
      </button>

      {/* 4 · Download certificate */}
      <button
        type="button"
        onClick={download}
        disabled={mic.recording}
        title="Download certificate as PDF"
        aria-label="Download certificate"
        className={DOWNLOAD_PILL}
      >
        <Download className="h-3.5 w-3.5" /> Download
      </button>
    </div>
  );
}
