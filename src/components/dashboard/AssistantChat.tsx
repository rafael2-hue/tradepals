"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Send, Loader2, Bot } from "lucide-react";
import { askAssistant, type ChatMsg } from "@/app/dashboard/assistant/actions";

const STARTERS = [
  "What's outstanding right now?",
  "How much am I owed?",
  "Which jobs need quoting?",
  "How many certs are outstanding?",
];

/** Read-only AI assistant chat (WEB-46). */
export default function AssistantChat() {
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, pending]);

  function ask(text: string) {
    const q = text.trim();
    if (!q || pending) return;
    const next: ChatMsg[] = [...messages, { role: "user", text: q }];
    setMessages(next);
    setInput("");
    setError(null);
    start(async () => {
      const res = await askAssistant(next);
      if (res.ok && res.reply) setMessages((m) => [...m, { role: "assistant", text: res.reply! }]);
      else setError(res.error || "Couldn't get an answer.");
    });
  }

  return (
    <div className="flex h-[calc(100vh-220px)] min-h-[420px] flex-col rounded-[22px] border border-line bg-paper shadow-soft">
      <div className="flex-1 space-y-4 overflow-y-auto p-5">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600">
              <Bot className="h-6 w-6" />
            </div>
            <p className="mt-3 text-[15px] font-medium text-ink">Ask about your business</p>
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
                className={`max-w-[80%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-[14px] ${
                  m.role === "user" ? "bg-brand-500 text-white" : "border border-line bg-canvas text-ink"
                }`}
              >
                {m.text}
              </div>
            </div>
          ))
        )}
        {pending ? (
          <div className="flex justify-start">
            <div className="flex items-center gap-2 rounded-2xl border border-line bg-canvas px-3.5 py-2.5 text-[14px] text-faint">
              <Loader2 className="h-4 w-4 animate-spin" /> Thinking…
            </div>
          </div>
        ) : null}
        {error ? <p className="text-[13px] text-red-600">{error}</p> : null}
        <div ref={endRef} />
      </div>

      <div className="flex items-center gap-2 border-t border-line p-3">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && ask(input)}
          placeholder="Ask anything about your business…"
          className="h-[44px] flex-1 rounded-full border border-line bg-canvas px-4 text-[14px] text-ink outline-none focus:border-brand-400 focus:bg-paper"
        />
        <button
          onClick={() => ask(input)}
          disabled={pending || !input.trim()}
          className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-full bg-brand-500 text-white hover:bg-brand-600 disabled:opacity-50"
          aria-label="Send"
        >
          <Send className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
