"use client";

import { useEffect, useRef, useState } from "react";
import SpeechRecognition, { useSpeechRecognition } from "react-speech-recognition";
import { Mic } from "@/lib/icons";

/**
 * Capture's notes: what the electrician jots down on the job, in their own shorthand,
 * read by the AI together with the photos (founder, 7 Oct 2026, from a first customer's
 * notes). A circuit list with points ("4 kitchen sockets x8") fills the schedule's
 * descriptions and points served; each defect becomes an observation with a suggested
 * code to confirm; anything marked fixed is recorded as rectified.
 *
 * Type, paste (a WhatsApp note to self) or dictate: the mic streams speech into the box.
 */
export default function CaptureNotes({
  value,
  onChange,
  disabled,
  demo,
}: {
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  demo?: boolean;
}) {
  const { transcript, listening, resetTranscript, browserSupportsSpeechRecognition } = useSpeechRecognition();
  const base = useRef("");
  const [error, setError] = useState<string | null>(null);

  // Stream the live transcript after whatever was already in the box.
  useEffect(() => {
    if (listening) onChange((base.current ? `${base.current}\n` : "") + transcript);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transcript, listening]);

  function toggleMic() {
    if (!browserSupportsSpeechRecognition) {
      setError("Dictation isn't supported in this browser. Try Safari or Chrome.");
      return;
    }
    if (listening) {
      void SpeechRecognition.stopListening();
      return;
    }
    setError(null);
    base.current = value.trim();
    resetTranscript();
    void SpeechRecognition.startListening({ continuous: true, language: "en-GB" });
  }

  return (
    <section>
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-[13px] font-semibold text-ink">Your notes</h3>
        {demo ? <span className="text-[12px] text-faint">Sample notes</span> : null}
      </div>
      <p className="mt-0.5 text-[12px] text-faint">Circuits and points, defects, anything fixed. Shorthand is fine.</p>
      <div className="relative mt-3">
        <textarea
          aria-label="Your notes"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          readOnly={demo}
          rows={6}
          placeholder={"4 kitchen sockets x8\nFused spur near sink C1\nCracked socket in lounge (replaced)"}
          className="w-full resize-y rounded-lg border border-transparent bg-canvas px-3.5 py-3 pr-14 text-[14px] leading-relaxed text-ink outline-none transition-colors placeholder:text-faint hover:border-line focus:border-ink/30 focus:bg-paper disabled:opacity-60"
        />
        {demo ? null : (
          <button
            type="button"
            onClick={toggleMic}
            disabled={disabled}
            aria-pressed={listening}
            aria-label={listening ? "Stop dictating" : "Dictate notes"}
            title={listening ? "Stop" : "Dictate"}
            className={`absolute right-2 top-2 flex h-10 w-10 items-center justify-center rounded-lg transition-colors ${
              listening ? "bg-red-600 text-white" : "bg-paper text-ink shadow-button hover:bg-canvas"
            }`}
          >
            <Mic className="h-[18px] w-[18px]" />
          </button>
        )}
      </div>
      {listening ? <p className="mt-1.5 text-[12px] text-red-600">Listening. Tap the mic to stop.</p> : null}
      {error ? <p className="mt-1.5 text-[12px] text-red-600">{error}</p> : null}
    </section>
  );
}
