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

export type AudioCapture = { base64: string; mime: string };

export function useMicRecorder() {
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);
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
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      mr.start();
      recorderRef.current = mr;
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
        setRecording(false);
        return resolve(null);
      }
      mr.onstop = async () => {
        streamRef.current?.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        recorderRef.current = null;
        setRecording(false);
        const mime = mr.mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: mime });
        if (blob.size === 0) return resolve(null);
        resolve({ base64: await blobToBase64(blob), mime });
      };
      mr.stop();
    });
  }

  return { recording, error, supported, start, stop };
}
