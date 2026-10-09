"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import SpeechRecognition, { useSpeechRecognition } from "react-speech-recognition";
import { Send, Loader2, Mic, At, Paperclip, X, Check, ArrowRight } from "@/lib/icons";
import { askAssistant, runAssistantTool, generateChatTitle, type ChatMsg } from "@/app/dashboard/assistant/actions";
import { useAuth } from "./AuthProvider";
import { loadConversation, saveConversation, renameConversation, type StoredMsg } from "@/lib/assistant-store";
import { createClient } from "@/lib/supabase/client";

// WEB-291 — a file the user uploaded into the chat (stored in the `documents` bucket).
// Its metadata rides along to the agent so it can propose attach_document with the path.
export type ChatAttachment = { name: string; path: string; mime: string; size: number };
const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

const STARTERS = [
  "What's outstanding right now?",
  "How much am I owed?",
  "Draft an invoice for 2 double sockets at £140 for Jane Doe",
  "Start a project for the Co-op refit",
];

const TOOL_LABEL: Record<string, string> = {
  create_invoice: "Draft invoice",
  create_quote: "Draft quote",
  create_project: "New project",
  add_customer: "Add customer",
  send_invoice: "Send invoice",
  mark_invoice_paid: "Mark invoice paid",
  mark_invoiced: "Mark invoiced",
  mark_complete: "Mark complete",
  send_quote: "Send quote",
  reassign_job: "Reassign job",
  update_project_status: "Update project",
  schedule_job: "Schedule job",
  reply_on_job: "Send message",
  pass_lead: "Pass lead",
};

const MAX_CONTINUE = 3; // bound the chained-action loop (WEB-160)

type Action = { tool: string; args: Record<string, unknown>; say: string; cont?: boolean; depth?: number; openAfter?: boolean };
type Status = "proposed" | "running" | "done" | "failed" | "cancelled";
type UIMsg = { role: "user" | "assistant"; text: string; action?: Action; status?: Status };

/** Our assistant mark — a sphere + a small orbiting one (the Orb), not a robot. */
function OrbMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <circle cx="10.5" cy="13.5" r="6.4" />
      <circle cx="18.2" cy="6.4" r="2.6" />
    </svg>
  );
}

function argLines(action: Action): string[] {
  const a = action.args;
  const s = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
  if (action.tool === "create_invoice") {
    const items = Array.isArray(a.lineItems) ? (a.lineItems as Record<string, unknown>[]) : [];
    const total = items.reduce((t, l) => t + (Number(l.quantity) || 1) * (Number(l.unitPrice) || 0), 0);
    return [
      `Customer: ${s(a.name) || "—"}`,
      ...items.map((l) => `• ${s(l.description) || "Item"} — ${Number(l.quantity) || 1} × £${Number(l.unitPrice) || 0}`),
      `Total: £${total.toFixed(2)}${a.taxRate ? ` (+${Number(a.taxRate)}% tax)` : ""}`,
    ];
  }
  if (action.tool === "create_quote") return [`Customer: ${s(a.name) || "—"}`, ...(a.description ? [`Job: ${s(a.description).slice(0, 80)}`] : [])];
  if (action.tool === "create_project") return [`Name: ${s(a.name) || "—"}`, ...(a.clientCompany ? [`Client: ${s(a.clientCompany)}`] : [])];
  if (action.tool === "add_customer") return [`Name: ${s(a.name) || "—"}`, ...(a.phone ? [`Phone: ${s(a.phone)}`] : []), ...(a.email ? [`Email: ${s(a.email)}`] : [])];
  if (action.tool === "pass_lead") return [`To: ${s(a.refereeEmail) || "—"}`, ...(a.note ? [`Note: ${s(a.note)}`] : [])];
  if (action.tool === "schedule_job") return [...(a.scheduledAt ? [`When: ${s(a.scheduledAt)}`] : [])];
  if (action.tool === "reply_on_job") return [...(a.body ? [`Message: ${s(a.body).slice(0, 80)}`] : [])];
  return [];
}

/**
 * AI assistant + agent chat (WEB-46 v2). Answers questions over the account, opens
 * pages, and proposes actions (draft invoice / project / customer) that run only on
 * an explicit Confirm — bounded by the signed-in user's permissions. Chrome-less.
 */
export default function AssistantChat({
  conversationId,
  onPersist,
  initialPrompt,
  onInitialConsumed,
}: {
  conversationId: string;
  onPersist?: () => void;
  /** WEB-451 — a prompt seeded from the Home command bar, auto-sent once on mount. */
  initialPrompt?: string;
  onInitialConsumed?: () => void;
}) {
  const router = useRouter();
  const { ctx } = useAuth();
  const userId = ctx.userId;
  const [messages, setMessages] = useState<UIMsg[]>([]);
  const [input, setInput] = useState("");
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const baseRef = useRef("");
  const hydrated = useRef(false);
  const wasFresh = useRef(false); // this thread had no messages when mounted
  const titledRef = useRef(false); // AI title generated once per fresh thread
  const sentInitial = useRef(false); // seeded Home-command-bar prompt sent once
  const [ready, setReady] = useState(false); // hydration complete (WEB-451)
  const { transcript, listening, resetTranscript, browserSupportsSpeechRecognition, isMicrophoneAvailable } =
    useSpeechRecognition();

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, pending]);

  // Hydrate this thread on mount — server-first, local cache fallback (WEB-161/167).
  // The parent keys AssistantChat by conversationId, so each mount owns exactly one
  // thread — no cross-id races.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const conv = await loadConversation(userId, conversationId);
      const hasMessages = !!(conv && conv.messages.length);
      if (!cancelled && hasMessages) {
        setMessages(conv!.messages.map((m) => ({ role: m.role, text: m.text })));
      }
      wasFresh.current = !hasMessages; // a brand-new thread → eligible for an AI title
      hydrated.current = true;
      if (!cancelled) setReady(true);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist after every change. Store role+text only — transient UI fields (the
  // proposed-action card, running/done status) aren't part of the saved transcript.
  useEffect(() => {
    if (!hydrated.current) return;
    const plain: StoredMsg[] = messages.map((m) => ({ role: m.role, text: m.text }));
    saveConversation(userId, conversationId, plain);
    onPersist?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages]);

  // After the first complete exchange of a freshly-started thread, generate a
  // concise AI title and apply it once (WEB-168). Reopened threads keep their
  // title; failures keep the first-message placeholder. Never blocks the reply.
  useEffect(() => {
    if (!hydrated.current || titledRef.current || !wasFresh.current) return;
    const hasUser = messages.some((m) => m.role === "user" && m.text.trim());
    const hasAssistant = messages.some((m) => m.role === "assistant" && m.text.trim());
    if (!hasUser || !hasAssistant) return;
    titledRef.current = true;
    void (async () => {
      const res = await generateChatTitle(messages.map((m) => ({ role: m.role, text: m.text })));
      if (res.ok && res.title) {
        renameConversation(userId, conversationId, res.title);
        onPersist?.();
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages]);

  // WEB-451 — when opened from the Home command bar with a seeded prompt, send it
  // once as soon as the (fresh) thread has hydrated, then tell the dock to clear it.
  useEffect(() => {
    if (!ready || sentInitial.current || !initialPrompt?.trim()) return;
    sentInitial.current = true;
    ask(initialPrompt);
    onInitialConsumed?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, initialPrompt]);

  // Real-time voice: stream the live transcript into the composer while listening.
  useEffect(() => {
    if (listening) setInput((baseRef.current ? `${baseRef.current} ` : "") + transcript);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transcript, listening]);

  useEffect(() => {
    if (isMicrophoneAvailable === false) setError("Microphone access is blocked — allow it in your browser, then try again.");
  }, [isMicrophoneAvailable]);

  // One agent turn over the given history. The agent may have already run lookups
  // server-side; we just render its terminal step (answer / navigate / proposed action).
  function runTurn(history: ChatMsg[], depth: number, atts?: ChatAttachment[]) {
    start(async () => {
      const res = await askAssistant(history, atts);
      if (!res.ok || !res.intent) {
        setError(res.error || "Couldn't get an answer.");
        return;
      }
      const it = res.intent;
      if (it.type === "answer") {
        setMessages((m) => [...m, { role: "assistant", text: it.text }]);
      } else if (it.type === "navigate") {
        setMessages((m) => [...m, { role: "assistant", text: it.say }]);
        router.push(it.path);
      } else {
        setMessages((m) => [
          ...m,
          { role: "assistant", text: it.say, action: { tool: it.tool, args: it.args, say: it.say, cont: it.continue === true, openAfter: it.openAfter === true, depth }, status: "proposed" },
        ]);
      }
    });
  }

  function ask(text: string) {
    const q = text.trim();
    if ((!q && attachments.length === 0) || pending || uploading) return;
    const full = attachments.length ? `${q}\n\n[Attached: ${attachments.map((a) => a.name).join(", ")}]` : q;
    const history: ChatMsg[] = [...messages.map((m) => ({ role: m.role, text: m.text })), { role: "user", text: full }];
    setMessages((m) => [...m, { role: "user", text: full }]);
    const sent = attachments;
    setInput("");
    setAttachments([]);
    setError(null);
    runTurn(history, 0, sent.length ? sent : undefined);
  }

  function runAction(idx: number, action: Action) {
    setMessages((arr) => arr.map((x, i) => (i === idx ? { ...x, status: "running" } : x)));
    start(async () => {
      const res = await runAssistantTool(action.tool, action.args);
      setMessages((arr) => arr.map((x, i) => (i === idx ? { ...x, status: res.ok ? "done" : "failed", text: res.message } : x)));
      // Open the record only when the user asked to (openAfter, WEB-165) — not after
      // every send/mark. The chat is non-modal now, so this lands on a live page.
      if (res.ok && res.gotoPath && action.openAfter) router.push(res.gotoPath);
      // Chained actions: if the agent flagged more to do, continue the plan with the
      // result folded into history. Bounded by MAX_CONTINUE; each step still confirms.
      const depth = action.depth ?? 0;
      if (res.ok && action.cont && depth < MAX_CONTINUE) {
        const history: ChatMsg[] = messages.map((m, i) => ({ role: m.role, text: i === idx ? res.message : m.text }));
        runTurn(history, depth + 1);
      }
    });
  }
  function cancelAction(idx: number) {
    setMessages((arr) => arr.map((x, i) => (i === idx ? { ...x, status: "cancelled", text: "Okay, I won't do that." } : x)));
  }

  /** Strip obvious fillers + tidy whitespace; Gemini handles the rest. */
  function cleanupTranscript(s: string): string {
    return s
      .replace(/\b(?:u+m+|u+h+|e+r+m+|hm+)\b/gi, "")
      .replace(/\s+([.,!?])/g, "$1")
      .replace(/\s{2,}/g, " ")
      .trim();
  }
  function voiceClick() {
    if (!browserSupportsSpeechRecognition) {
      setError("Voice isn't supported in this browser — try Chrome, Edge or Safari.");
      return;
    }
    if (listening) {
      SpeechRecognition.stopListening();
      setInput((v) => cleanupTranscript(v)); // leave the final text editable, don't auto-send
      return;
    }
    setError(null);
    baseRef.current = input.trim();
    resetTranscript();
    void SpeechRecognition.startListening({ continuous: true, language: "en-GB" });
  }

  // WEB-291 — actually upload picked files to the documents bucket so the agent can
  // attach them (attach_document, WEB-231). Path is namespaced under the user for RLS.
  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const list = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!list.length) return;
    setError(null);
    setUploading(true);
    const supabase = createClient();
    try {
      for (const file of list) {
        if (file.size > MAX_UPLOAD_BYTES) {
          setError(`${file.name} is over 20MB — pick a smaller file.`);
          continue;
        }
        const safe = file.name.replace(/[^A-Za-z0-9._-]/g, "_");
        const path = `${userId}/spark/${crypto.randomUUID()}-${safe}`;
        const { error: upErr } = await supabase.storage
          .from("documents")
          .upload(path, file, { contentType: file.type || "application/octet-stream", upsert: false });
        if (upErr) {
          setError(`Couldn't upload ${file.name}.`);
          continue;
        }
        setAttachments((a) => [...a, { name: file.name, path, mime: file.type || "application/octet-stream", size: file.size }]);
      }
    } finally {
      setUploading(false);
    }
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
            <p className="mt-1 text-[13px] text-faint">Ask about your business, or tell me to draft something.</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {STARTERS.map((s) => (
                <button key={s} onClick={() => ask(s)} className="rounded-full px-3 py-1.5 text-[13px] text-muted transition-colors hover:bg-ink/5 hover:text-ink">
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[85%] ${m.role === "user" ? "" : "w-full"}`}>
                <div
                  className={`inline-block whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-[13px] ${
                    m.role === "user" ? "bg-ink text-paper" : "border border-line bg-canvas text-ink"
                  }`}
                >
                  {m.text}
                </div>

                {/* Action proposal card — runs only on Confirm */}
                {m.action && m.status === "proposed" ? (
                  <div className="mt-2 rounded-xl border border-line bg-paper p-3 shadow-soft">
                    <p className="text-[12px] font-medium text-ink-700">{TOOL_LABEL[m.action.tool] ?? "Action"}</p>
                    <ul className="mt-1 space-y-0.5 text-[12px] text-muted">
                      {argLines(m.action).map((l, k) => <li key={k}>{l}</li>)}
                    </ul>
                    <div className="mt-2.5 flex gap-2">
                      <button onClick={() => runAction(i, m.action!)} className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-1.5 text-[12px] font-medium text-white hover:bg-primary-hover">
                        Confirm <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                      <button onClick={() => cancelAction(i)} className="rounded-full px-3 py-1.5 text-[12px] text-muted hover:text-ink">Cancel</button>
                    </div>
                  </div>
                ) : null}
                {m.status === "running" ? (
                  <p className="mt-1 inline-flex items-center gap-1 text-[12px] text-faint"><Loader2 className="h-3 w-3 animate-spin" /> Working…</p>
                ) : null}
                {m.status === "done" ? (
                  <p className="mt-1 inline-flex items-center gap-1 text-[12px] text-green-600"><Check className="h-3.5 w-3.5" /> Done</p>
                ) : null}
              </div>
            </div>
          ))
        )}
        {pending && messages[messages.length - 1]?.role === "user" ? (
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
        {attachments.length > 0 || uploading ? (
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            {attachments.map((a, i) => (
              <span key={i} className="flex items-center gap-1 rounded-full border border-line bg-canvas px-2 py-0.5 text-[12px] text-muted">
                <Paperclip className="h-3 w-3" />
                {a.name}
                <button onClick={() => setAttachments((arr) => arr.filter((_, x) => x !== i))} aria-label="Remove" className="hover:text-ink">
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
            {uploading ? (
              <span className="inline-flex items-center gap-1 text-[12px] text-faint">
                <Loader2 className="h-3 w-3 animate-spin" /> Uploading…
              </span>
            ) : null}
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
            placeholder="Ask anything, or tell me to do something…"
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
              <button
                onClick={voiceClick}
                disabled={!browserSupportsSpeechRecognition}
                title={!browserSupportsSpeechRecognition ? "Voice isn't supported in this browser" : listening ? "Stop" : "Voice"}
                className={`${
                  listening
                    ? "flex h-8 w-8 items-center justify-center rounded-full border border-red-300 bg-red-50 text-red-600"
                    : ghost
                } ${!browserSupportsSpeechRecognition ? "opacity-40" : ""} transition-colors`}
              >
                <Mic className="h-4 w-4" />
              </button>
              <button
                onClick={() => ask(input)}
                disabled={pending || uploading || (!input.trim() && attachments.length === 0)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-white hover:bg-primary-hover disabled:opacity-40"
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
