"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import SpeechRecognition, { useSpeechRecognition } from "react-speech-recognition";
import { ChatCircleText, ChevronUp, Loader2, Check, Mic } from "@/lib/icons";
import { TYPE } from "@/lib/type-scale";
import { submitFeedback } from "@/app/dashboard/feedback/actions";
import { useSidebarCollapsed } from "./sidebar-context";
import Tip from "./Tip";

/**
 * In-app feedback (WEB-197) — a permanent, always-available control above Help & resources.
 * Non-modal popover (CLAUDE.md #10 style, no backdrop — the app stays usable): pick a type,
 * write a message, submit → stored + a notification email fires, then a thank-you.
 */
const KINDS = [
  { key: "issue", label: "Issue" },
  { key: "idea", label: "Idea" },
  { key: "feature", label: "Feature" },
] as const;

export default function FeedbackButton({ tipSide = "top" }: { tipSide?: "top" | "right" } = {}) {
  const collapsed = useSidebarCollapsed();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<string>("issue");
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const rootRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const baseRef = useRef("");
  // Collapsed rail: the popover is portaled to <body> (see below), so it's anchored
  // to the trigger with fixed coords instead of the rail's clipped absolute box.
  const [coords, setCoords] = useState<{ left: number; bottom: number } | null>(null);
  const { transcript, listening, resetTranscript, browserSupportsSpeechRecognition } = useSpeechRecognition();

  // Voice input (Web Speech API, same as SPARK) — stream the live transcript into the message.
  useEffect(() => {
    if (listening) setMessage((baseRef.current ? `${baseRef.current} ` : "") + transcript);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transcript, listening]);

  function voiceClick() {
    if (!browserSupportsSpeechRecognition) {
      setError("Voice isn't supported in this browser — try Chrome, Edge or Safari.");
      return;
    }
    if (listening) {
      SpeechRecognition.stopListening();
      return;
    }
    setError(null);
    baseRef.current = message.trim();
    resetTranscript();
    void SpeechRecognition.startListening({ continuous: true, language: "en-GB" });
  }

  // Dismissible + exclusive, but non-modal (no backdrop) — outside-click + Escape close.
  // The popover may be portaled to <body> (collapsed rail), so it's outside rootRef —
  // treat a click inside popRef as inside too.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (rootRef.current?.contains(t) || popRef.current?.contains(t)) return;
      close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    // Keep the portaled panel anchored to the trigger if the viewport changes.
    const reanchor = () => {
      if (!collapsed || !btnRef.current) return;
      const r = btnRef.current.getBoundingClientRect();
      setCoords({ left: r.left, bottom: window.innerHeight - r.top + 8 });
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", reanchor);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", reanchor);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, collapsed]);

  // Open/close. When opening in the rail, measure the trigger first so the portaled
  // popover appears anchored on the first paint (no flash at 0,0).
  function toggle() {
    if (!open && collapsed && btnRef.current) {
      const r = btnRef.current.getBoundingClientRect();
      setCoords({ left: r.left, bottom: window.innerHeight - r.top + 8 });
    }
    setOpen((v) => !v);
  }

  function close() {
    if (listening) SpeechRecognition.stopListening();
    setOpen(false);
    setTimeout(() => {
      setDone(false);
      setError(null);
    }, 150);
  }

  function submit() {
    const msg = message.trim();
    if (!msg) {
      setError("Add a message first.");
      return;
    }
    setError(null);
    start(async () => {
      const r = await submitFeedback({ type: kind, message: msg, pageUrl: window.location.pathname });
      if (r.error) {
        setError(r.error);
        return;
      }
      setDone(true);
      setMessage("");
      setTimeout(() => close(), 1400);
    });
  }

  const panelBody = done ? (
    <div className="flex items-center gap-2 px-1 py-4 text-[13px] text-green-600">
      <Check className="h-4 w-4" /> Thanks — we&apos;ve got it.
    </div>
  ) : (
    <>
      <p className="px-1 text-[12px] font-medium text-ink-700">Report an issue or request a feature</p>
      <div className="mt-2 flex gap-1.5">
        {KINDS.map((k) => (
          <button
            key={k.key}
            onClick={() => setKind(k.key)}
            className={`flex-1 rounded-lg border px-2 py-1 text-[12px] transition-colors ${
              kind === k.key ? "border-ink bg-ink text-paper" : "border-line text-muted hover:bg-canvas"
            }`}
          >
            {k.label}
          </button>
        ))}
      </div>
      <textarea
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        rows={3}
        placeholder={
          kind === "issue" ? "What went wrong?" : kind === "feature" ? "What would you like to see?" : "Tell us your idea…"
        }
        className="mt-2 w-full resize-none rounded-lg border border-line bg-canvas px-2.5 py-2 text-[13px] text-ink outline-none focus:border-ink/40 focus:bg-paper"
      />
      {error ? <p className="mt-1 text-[12px] text-red-600">{error}</p> : null}
      <div className="mt-2 flex items-center justify-between">
        <button
          onClick={voiceClick}
          disabled={!browserSupportsSpeechRecognition}
          title={
            !browserSupportsSpeechRecognition
              ? "Voice isn't supported in this browser"
              : listening
                ? "Stop recording"
                : "Record your feedback"
          }
          className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
            listening
              ? "border border-red-300 bg-red-50 text-red-600"
              : "text-muted hover:bg-canvas hover:text-ink"
          } ${!browserSupportsSpeechRecognition ? "opacity-40" : ""}`}
        >
          <Mic className="h-4 w-4" />
        </button>
        <button
          onClick={submit}
          disabled={pending}
          className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-1.5 text-[12px] font-medium text-white hover:bg-primary-hover disabled:opacity-50"
        >
          {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null} Send
        </button>
      </div>
      {listening ? (
        <p className="mt-1.5 flex items-center gap-1 text-[11px] text-red-600">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500" /> Listening… tap the mic to stop
        </p>
      ) : null}
    </>
  );

  return (
    <div ref={rootRef} className="relative">
      {/* Expanded: absolute popover above the button (unchanged). */}
      {open && !collapsed ? (
        <div className="app-frame-pop absolute bottom-full left-0 z-40 mb-2 w-[280px] rounded-xl border border-line bg-paper p-3 shadow-lg">
          {panelBody}
        </div>
      ) : null}
      {/* Collapsed rail: portal to <body> so the 280px panel escapes the rail's
          transform/clip and opens at full width, anchored to the trigger. */}
      {open && collapsed
        ? createPortal(
            <div
              ref={popRef}
              style={{ position: "fixed", left: coords?.left ?? 0, bottom: coords?.bottom ?? 0 }}
              className="z-[60] w-[280px] rounded-xl border border-line bg-paper p-3 shadow-lg"
            >
              {panelBody}
            </div>,
            document.body,
          )
        : null}
      <button
        ref={btnRef}
        onClick={toggle}
        aria-label={collapsed ? "Feedback" : undefined}
        className={
          collapsed
            ? `group/tip relative flex h-9 w-9 items-center justify-center rounded-full text-ink transition-colors hover:bg-paper ${open ? "bg-paper" : ""}`
            : `flex h-[var(--footer-row)] w-full items-center gap-2.5 rounded-xl px-3 ${TYPE.item} text-muted hover:bg-paper hover:text-ink`
        }
      >
        <ChatCircleText size={collapsed ? 18 : 14} weight={collapsed ? "regular" : undefined} className="shrink-0" />
        {collapsed && !open ? <Tip label="Feedback" side={tipSide} /> : null}
        {!collapsed ? (
          <>
            <span className="flex-1 text-left">Feedback</span>
            <ChevronUp className={`h-3.5 w-3.5 text-faint transition-transform ${open ? "rotate-180" : ""}`} />
          </>
        ) : null}
      </button>
    </div>
  );
}
