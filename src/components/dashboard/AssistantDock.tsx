"use client";

import { useEffect, useState } from "react";
import { Clock, Plus, X, PanelRight, ChevronDown } from "@/lib/icons";
import { Menu, MenuButton, MenuItems } from "./Menu";
import AssistantChat from "./AssistantChat";

/**
 * Assistant launcher + panel (WEB-139). A small "Ask" pill sits on the gray
 * beneath the canvas (à la Linear's "Ask Linear") with a history icon; clicking
 * opens the chat panel in place, above the pill. A dock toggle pins it as a
 * persistent right-side column. Our Orb + neutral palette — adapted, not a copy.
 */
function OrbMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <circle cx="10.5" cy="13.5" r="6.4" />
      <circle cx="18.2" cy="6.4" r="2.6" />
    </svg>
  );
}

export default function AssistantDock() {
  const [open, setOpen] = useState(false);
  const [docked, setDocked] = useState(false);
  const [chatKey, setChatKey] = useState(0); // bump to start a fresh conversation

  // Escape closes the floating panel (docked column stays — rule #10).
  useEffect(() => {
    if (!open || docked) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, docked]);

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
        <MenuItems align="start" width={220}>
          <button
            onClick={() => setChatKey((k) => k + 1)}
            className="flex w-full items-center gap-2 px-4 py-2 text-[13px] text-muted hover:bg-canvas hover:text-ink"
          >
            <Plus className="h-4 w-4" /> New conversation
          </button>
          <p className="px-4 py-2 text-[12px] text-faint">Past conversations appear here.</p>
        </MenuItems>
      </Menu>
      <div className="ml-auto flex items-center gap-0.5">
        <button onClick={() => setChatKey((k) => k + 1)} title="New chat" className={iconBtn}>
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
      <aside className="fixed right-0 top-0 z-40 flex h-full w-[380px] flex-col border-l border-line bg-paper shadow-soft">
        {header}
        <div className="min-h-0 flex-1">
          <AssistantChat key={chatKey} />
        </div>
      </aside>
    );
  }

  return (
    <>
      {open ? (
        <>
          {/* dismiss on outside-click (#10) */}
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          {/* Corner-pinned panel: bottom-right, grows upward, right edge aligned with the pill. */}
          <div className="fixed bottom-12 right-6 z-50 flex h-[560px] max-h-[calc(100vh-7rem)] w-[380px] max-w-[calc(100vw-3rem)] flex-col overflow-hidden rounded-2xl border border-line bg-paper shadow-lift">
            {header}
            <div className="min-h-0 flex-1">
              <AssistantChat key={chatKey} />
            </div>
          </div>
        </>
      ) : null}

      {/* Trigger pill — bottom-right, tied to the SAME --footer-y / --footer-row
          tokens as the sidebar "Help & resources" tab so their centres line up
          on one bottom line and stay aligned (WEB-139). */}
      <div className="fixed bottom-0 right-6 z-50 flex items-center gap-1.5 pb-[var(--footer-y)]">
        <button
          onClick={() => setOpen((o) => !o)}
          className="flex h-[var(--footer-row)] items-center gap-1.5 rounded-full bg-paper px-3 text-[12px] font-medium text-ink shadow-button transition-colors hover:bg-canvas"
        >
          <OrbMark className="h-3.5 w-3.5 text-ink" />
          Ask AI
        </button>
        <button
          onClick={() => setOpen(true)}
          title="History"
          aria-label="Conversation history"
          className="flex h-[var(--footer-row)] w-[var(--footer-row)] items-center justify-center rounded-full bg-paper text-muted shadow-button transition-colors hover:text-ink"
        >
          <Clock className="h-3.5 w-3.5" />
        </button>
      </div>
    </>
  );
}
