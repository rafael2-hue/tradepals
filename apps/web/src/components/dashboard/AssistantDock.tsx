"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, X, PanelRight, ChevronDown, Trash2 } from "@/lib/icons";
import { Menu, MenuButton, MenuItems } from "./Menu";
import { useAuth } from "./AuthProvider";
import {
  listConversations,
  listLocalConversations,
  deleteConversation,
  newConversationId,
  type ConversationMeta,
} from "@/lib/assistant-store";
import { OPEN_ASSISTANT_EVENT, type OpenAssistantDetail } from "@/lib/assistant-events";
import AssistantChat from "./AssistantChat";

/**
 * Assistant launcher + panel (WEB-139). A small "Ask" pill sits on the gray
 * beneath the canvas (à la Linear's "Ask Linear") with a history icon; clicking
 * opens the chat panel in place, above the pill. A dock toggle pins it as a
 * persistent right-side column. Our Orb + neutral palette — adapted, not a copy.
 *
 * Conversations persist locally (WEB-161): the active thread survives close/reopen
 * + reload, the "New conversation" dropdown lists past threads to reopen, and
 * starting a new one keeps the old in history (never wipes it).
 */
function OrbMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <circle cx="10.5" cy="13.5" r="6.4" />
      <circle cx="18.2" cy="6.4" r="2.6" />
    </svg>
  );
}

function timeAgo(ts: number): string {
  const s = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return `${Math.floor(d / 7)}w ago`;
}

export default function AssistantDock() {
  const { ctx } = useAuth();
  const userId = ctx.userId;
  const [open, setOpen] = useState(false);
  const [docked, setDocked] = useState(false);
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null); // seeded from Home (WEB-451)
  const [convos, setConvos] = useState<ConversationMeta[]>([]);
  const [activeId, setActiveId] = useState(""); // set on mount (avoids SSR/hydration mismatch)

  // Frequent + cheap: re-read the local cache (after each saved turn).
  const refreshLocal = useCallback(() => setConvos(listLocalConversations(userId)), [userId]);
  // Occasional + async: fold in cross-device threads from the server.
  const syncFromServer = useCallback(async () => {
    setConvos(await listConversations(userId));
  }, [userId]);

  // On mount, resume the most recent thread (so a reload lands back in it); else
  // fresh. Seed instantly from the local cache, then sync the server in.
  useEffect(() => {
    const local = listLocalConversations(userId);
    setConvos(local);
    setActiveId(local[0]?.id ?? newConversationId());
    void syncFromServer();
  }, [userId, syncFromServer]);

  // Opening the panel re-syncs so threads from another device show up.
  useEffect(() => {
    if (open) void syncFromServer();
  }, [open, syncFromServer]);

  // WEB-451 — open (and optionally seed) the assistant from the Home command bar.
  // With a prompt, start a fresh thread so the question isn't appended to an old one.
  useEffect(() => {
    function onOpen(e: Event) {
      const prompt = (e as CustomEvent<OpenAssistantDetail>).detail?.prompt?.trim();
      if (prompt) {
        setActiveId(newConversationId());
        setPendingPrompt(prompt);
      }
      setOpen(true);
    }
    window.addEventListener(OPEN_ASSISTANT_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_ASSISTANT_EVENT, onOpen);
  }, []);

  function startNew() {
    refreshLocal(); // the current thread is already saved by the chat's persist effect
    setActiveId(newConversationId());
  }
  function openConvo(id: string) {
    setActiveId(id);
    setOpen(true);
  }
  function removeConvo(id: string) {
    const next = deleteConversation(userId, id);
    setConvos(next);
    if (id === activeId) setActiveId(next[0]?.id ?? newConversationId());
  }

  const iconBtn =
    "flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-canvas hover:text-ink";

  const header = (
    <div className="flex items-center gap-2 border-b border-line px-3 py-2.5">
      <OrbMark className="h-4 w-4 shrink-0 text-ink" />
      <Menu>
        <MenuButton className="flex items-center gap-1 rounded-md px-1.5 py-1 text-[13px] font-medium text-ink transition-colors hover:bg-canvas">
          New conversation
          <ChevronDown className="h-3.5 w-3.5 text-faint" />
        </MenuButton>
        <MenuItems align="start" width={272}>
          <div className="p-1">
            <button
              onClick={startNew}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-[13px] text-ink hover:bg-canvas"
            >
              <Plus className="h-4 w-4 text-muted" /> New conversation
            </button>
          </div>
          {convos.length === 0 ? (
            <p className="px-4 pb-3 pt-1 text-[12px] text-faint">Past conversations appear here.</p>
          ) : (
            <div className="px-1 pb-1">
              <p className="px-3 pb-1 pt-1 text-[11px] font-medium text-faint">Recent</p>
              <div className="max-h-72 space-y-0.5 overflow-y-auto">
                {convos.map((c) => (
                  <div
                    key={c.id}
                    className={`group flex items-center gap-1 rounded-lg pr-1 ${
                      c.id === activeId ? "bg-canvas" : "hover:bg-canvas"
                    }`}
                  >
                    <button onClick={() => openConvo(c.id)} className="min-w-0 flex-1 px-3 py-1.5 text-left">
                      <span className="block truncate text-[13px] text-ink">{c.title}</span>
                      <span className="block text-[11px] text-faint">{timeAgo(c.updatedAt)}</span>
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation(); // delete only — don't open it or close the menu
                        removeConvo(c.id);
                      }}
                      title="Delete conversation"
                      aria-label="Delete conversation"
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-faint opacity-0 transition-opacity hover:bg-ink/5 hover:text-ink group-hover:opacity-100 active:bg-ink/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </MenuItems>
      </Menu>
      <div className="ml-auto flex items-center gap-0.5">
        <button onClick={startNew} title="New chat" className={iconBtn}>
          <Plus className="h-4 w-4" />
        </button>
        <button
          onClick={() => setDocked((d) => !d)}
          title={docked ? "Float" : "Dock to side"}
          className={`${iconBtn} ${docked ? "bg-canvas text-ink" : ""}`}
        >
          <PanelRight className="h-4 w-4" />
        </button>
        <button
          onClick={() => {
            setOpen(false);
            setDocked(false);
          }}
          title="Close"
          className={iconBtn}
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );

  // Docked: a persistent right-side column (no backdrop).
  if (docked) {
    return (
      // WEB-322 — max-w clamps so the docked column never swallows a phone screen
      <aside className="fixed right-0 top-0 z-40 flex h-full w-[380px] max-w-[85vw] flex-col border-l border-line bg-paper shadow-soft">
        {header}
        <div className="min-h-0 flex-1">
          {activeId ? (
            <AssistantChat
              key={activeId}
              conversationId={activeId}
              onPersist={refreshLocal}
              initialPrompt={pendingPrompt ?? undefined}
              onInitialConsumed={() => setPendingPrompt(null)}
            />
          ) : null}
        </div>
      </aside>
    );
  }

  return (
    <>
      {open ? (
        // Non-modal companion (WEB-165): NO backdrop — the whole app stays interactive
        // while the chat is open, and an agent navigation lands on a live page (no
        // freeze). Closes only via the X, never on outside-click / navigation / Escape.
        // Deliberate exception to design rule #10 (which still governs Menu.tsx popovers).
        <div className="fixed bottom-12 right-6 z-50 flex h-[560px] max-h-[calc(100vh-7rem)] w-[380px] max-w-[calc(100vw-3rem)] flex-col overflow-hidden rounded-2xl border border-line bg-paper shadow-lift">
          {header}
          <div className="min-h-0 flex-1">
            {activeId ? (
            <AssistantChat
              key={activeId}
              conversationId={activeId}
              onPersist={refreshLocal}
              initialPrompt={pendingPrompt ?? undefined}
              onInitialConsumed={() => setPendingPrompt(null)}
            />
          ) : null}
          </div>
        </div>
      ) : null}
      {/* The old bottom-right "Ask AI" pill + history button were removed (WEB-451).
          The assistant now opens from the Home launcher's command bar via
          openAssistant() → OPEN_ASSISTANT_EVENT (listener above). The panel itself
          is unchanged — still the non-modal companion (no backdrop, closes on X). */}
    </>
  );
}
