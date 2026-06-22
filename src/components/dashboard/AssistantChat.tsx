"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Send, Loader2, Mic, At, Paperclip, X } from "@/lib/icons";
import { useMicRecorder } from "@/lib/useMicRecorder";
import { askAssistant, transcribeAudio, type ChatMsg } from "@/app/dashboard/assistant/actions";

const STARTERS = [
  "What's outstanding right now?",
  "How much am I owed?",
  "Which jobs need quoting?",
  "How many certs are outstanding?",
];

/** Our assistant mark — a sphere + a small orbiting one (the Orb), not a robot. */
function OrbMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <circle cx="10.5" cy="13.5" r="6.4" />
      <circle cx="18.2" cy="6.4" r="2.6" />
    </svg>
  );
}

/**
 * AI assistant chat (WEB-46 / WEB-139). Chrome-less: the parent (dock panel or
 * standalone page) provides the bordered frame. Composer matches the reference —
 * "Ask anything…" box with @ mention, attach, voice and send — in OUR palette
 * (neutral / onyx, no decorative blue #2/#6) with the Orb identity.
 */
export default function AssistantChat() {
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [files, setFiles] = useState<string[]>([]);
  const [pending, start] = useTransition();
  const [transcribing, setTranscribing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const mic = useMicRecorder();

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, pending]);

  function ask(text: string) {
    const q = text.trim();
    if ((!q && files.length === 0) || pending) return;
    const full = files.length ? `${q}\n\n[Attached: ${files.join(", ")}]` : q;
    const next: ChatMsg[] = [...messages, { role: "user", text: full }];
    setMessages(next);
    setInput("");
    setFiles([]);
    setError(null);
    start(async () => {
      const res = await askAssistant(next);
      if (res.ok && res.reply) setMessages((m) => [...m, { role: "assistant", text: res.reply! }]);
      else setError(res.error || "Couldn't get an answer.");
    });
  }

  async function micToggle() {
    if (mic.recording) {
      setTranscribing(true);
      const audio = await mic.stop();
      if (audio) {
        const res = await transcribeAudio(audio.base64, audio.mime);
        if (res.ok && res.text) setInput((v) => (v ? `${v} ${res.text}` : res.text!));
        else setError(res.error || "Couldn't transcribe.");
      }
      setTranscribing(false);
    } else {
      setError(null);
      mic.start();
    }
  }

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const names = Array.from(e.target.files ?? []).map((f) => f.name);
    if (names.length) setFiles((f) => [...f, ...names]);
    e.target.value = "";
  }

  const ghost = "flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-paper hover:text-ink";

  return (
    <div className="flex h-full w-full flex-col bg-paper">
      <div className="flex-1 space-y-4 overflow-y-auto p-5">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-canvas text-ink">
              <OrbMark className="h-6 w-6" />
            </div>
            <p className="mt-3 text-[13px] font-medium text-ink">How can I help?</p>
            <p className="mt-1 text-[13px] text-faint">Outstanding work, money owed, what to chase next.</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {STARTERS.map((s) => (
                <button
                  key={s}
                  onClick={() => ask(s)}
                  className="rounded-full border border-line bg-canvas px-3 py-1.5 text-[13px] text-muted hover:bg-paper hover:text-ink"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[80%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-[13px] ${
                  m.role === "user" ? "bg-ink text-white" : "border border-line bg-canvas text-ink"
                }`}
              >
                {m.text}
              </div>
            </div>
          ))
        )}
        {pending ? (
          <div className="flex justify-start">
            <div className="flex items-center gap-2 rounded-2xl border border-line bg-canvas px-3.5 py-2.5 text-[13px] text-faint">
              <Loader2 className="h-4 w-4 animate-spin" /> Thinking…
            </div>
          </div>
        ) : null}
        {error ? <p className="text-[13px] text-red-600">{error}</p> : null}
        <div ref={endRef} />
      </div>

      {/* Composer */}
      <div className="p-3">
        {files.length > 0 ? (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {files.map((f, i) => (
              <span key={i} className="flex items-center gap-1 rounded-full border border-line bg-canvas px-2 py-0.5 text-[12px] text-muted">
                {f}
                <button onClick={() => setFiles((arr) => arr.filter((_, x) => x !== i))} aria-label="Remove" className="hover:text-ink">
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        ) : null}
        <div className="rounded-2xl border border-line bg-canvas transition-colors focus-within:border-ink/30 focus-within:bg-paper">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                ask(input);
              }
            }}
            rows={1}
            placeholder="Ask anything…"
            className="block max-h-32 w-full resize-none bg-transparent px-3.5 pt-3 pb-1.5 text-[13px] text-ink outline-none placeholder:text-faint"
          />
          <div className="flex items-center gap-0.5 px-2 pb-2">
            <button onClick={() => setInput((v) => (v && !v.endsWith(" ") ? `${v} @` : `${v}@`))} title="Mention" className={ghost}>
              <At className="h-4 w-4" />
            </button>
            <button onClick={() => fileRef.current?.click()} title="Attach file" className={ghost}>
              <Paperclip className="h-4 w-4" />
            </button>
            <input ref={fileRef} type="file" multiple className="hidden" onChange={onPick} />
            <div className="ml-auto flex items-center gap-1">
              {mic.supported ? (
                <button
                  onClick={micToggle}
                  title={mic.recording ? "Stop" : "Voice"}
                  className={
                    mic.recording
                      ? "flex h-8 w-8 items-center justify-center rounded-full border border-red-300 bg-red-50 text-red-600"
                      : ghost
                  }
                >
                  {transcribing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mic className="h-4 w-4" />}
                </button>
              ) : null}
              <button
                onClick={() => ask(input)}
                disabled={pending || (!input.trim() && files.length === 0)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-ink text-white hover:bg-ink-700 disabled:opacity-40"
                aria-label="Send"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
