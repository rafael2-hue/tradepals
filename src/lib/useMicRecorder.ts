"use client";

import { useRef, useState } from "react";

/**
 * Shared browser-mic capture (WEB-71/72/61) — getUserMedia + MediaRecorder →
 * base64 audio for the Gemini pipeline. Reused by quote origination, invoice
 * voice-autofill, and cert voice fill. Degrades gracefully: callers should keep
 * a text path so a blocked mic / unsupported browser doesn't dead-end.
 */
async function blobToBase64(blob: Blob): Promise<string> {
  const buf = await blob.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

/**
 * Speech-optimised, low-bitrate capture (WEB-446 follow-up). The base64 audio posts
 * through a Server Action whose body is capped at 4 MB (Vercel's serverless request
 * ceiling — raising it would fail in prod). Recording mono Opus at ~24 kbps is plenty
 * for transcription and roughly 5–10× smaller than the browser default, so a real
 * customer walkthrough (~15+ min) fits instead of erroring "Body exceeded 4mb limit".
 * Feature-detected; falls back to the browser default codec if Opus isn't offered.
 */
const AUDIO_BITS_PER_SECOND = 24_000;
function pickRecorderOptions(): MediaRecorderOptions {
  const canCheck =
    typeof MediaRecorder !== "undefined" && typeof MediaRecorder.isTypeSupported === "function";
  for (const mimeType of ["audio/webm;codecs=opus", "audio/ogg;codecs=opus"]) {
    if (canCheck && MediaRecorder.isTypeSupported(mimeType)) {
      return { mimeType, audioBitsPerSecond: AUDIO_BITS_PER_SECOND };
    }
  }
  return { audioBitsPerSecond: AUDIO_BITS_PER_SECOND };
}

export type AudioCapture = { base64: string; mime: string };

export function useMicRecorder() {
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Live capture stream, exposed so a waveform visualiser can tap an AnalyserNode
  // off it while recording. Nulled the moment recording stops.
  const [stream, setStream] = useState<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);

  const supported =
    typeof navigator !== "undefined" &&
    !!navigator.mediaDevices?.getUserMedia &&
    typeof window !== "undefined" &&
    typeof window.MediaRecorder !== "undefined";

  async function start() {
    setError(null);
    if (!supported) {
      setError("Voice capture isn't supported in this browser.");
      return;
    }
    try {
      // Mono + browser DSP: smaller payload and cleaner speech on noisy job sites.
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
      });
      streamRef.current = stream;
      let mr: MediaRecorder;
      try {
        mr = new MediaRecorder(stream, pickRecorderOptions());
      } catch {
        mr = new MediaRecorder(stream); // options unsupported → browser default
      }
      chunksRef.current = [];
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      mr.start();
      recorderRef.current = mr;
      setStream(stream);
      setRecording(true);
    } catch {
      setError("Microphone access was blocked. Allow it, or type instead.");
    }
  }

  /** Stop and return the captured audio, or null if nothing was recorded. */
  function stop(): Promise<AudioCapture | null> {
    return new Promise((resolve) => {
      const mr = recorderRef.current;
      if (!mr || mr.state === "inactive") {
        setStream(null);
        setRecording(false);
        return resolve(null);
      }
      mr.onstop = async () => {
        streamRef.current?.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        recorderRef.current = null;
        setStream(null);
        setRecording(false);
        const mime = mr.mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: mime });
        if (blob.size === 0) return resolve(null);
        resolve({ base64: await blobToBase64(blob), mime });
      };
      mr.stop();
    });
  }

  return { recording, error, supported, stream, start, stop };
}
