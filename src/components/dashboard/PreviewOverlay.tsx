"use client";

import { useEffect } from "react";
import { X, type LucideIcon } from "@/lib/icons";

/**
 * Shared preview overlay primitive (WEB-441). Search-style: a blurred dark scrim
 * with a centred panel over the still-live app, closing on × / Escape / outside-click
 * — the same blur/centre treatment as <GlobalSearch>. Generic on purpose so it can be
 * reused (e.g. the cert preview modal, WEB-436): pass a title, any content, and up to
 * three contextual action buttons. Action buttons use the app's utility (white + faint
 * border) / onyx-primary look — small and clean, never pills (radius via the shared
 * tokens). Blue stays money-only, so it is not a variant here.
 */
export type PreviewAction = {
  label: string;
  icon?: LucideIcon;
  /** "primary" = onyx fill; anything else = white utility button. */
  variant?: "primary" | "utility";
  onClick?: () => void;
  /** When set the action renders as an <a> (download / open-in-tab). */
  href?: string;
  download?: boolean | string;
  target?: string;
};

const ACTION_BASE =
  "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors disabled:opacity-50";
const PRIMARY = `${ACTION_BASE} bg-ink text-paper hover:bg-ink-700`;
const UTILITY = `${ACTION_BASE} border border-line bg-paper text-ink shadow-button hover:bg-canvas`;

function ActionButton({ action, onAfter }: { action: PreviewAction; onAfter?: () => void }) {
  const cls = action.variant === "primary" ? PRIMARY : UTILITY;
  const Icon = action.icon;
  const inner = (
    <>
      {Icon ? <Icon className="h-3.5 w-3.5" strokeWidth={2} /> : null}
      {action.label}
    </>
  );
  const handle = () => {
    action.onClick?.();
    onAfter?.();
  };
  return action.href ? (
    <a
      href={action.href}
      download={action.download}
      target={action.target}
      rel={action.target === "_blank" ? "noopener noreferrer" : undefined}
      onClick={handle}
      className={cls}
    >
      {inner}
    </a>
  ) : (
    <button type="button" onClick={handle} className={cls}>
      {inner}
    </button>
  );
}

export default function PreviewOverlay({
  open,
  onClose,
  title,
  subtitle,
  actions = [],
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  actions?: PreviewAction[];
  children: React.ReactNode;
}) {
  // Escape closes (only while open) — outside-click + the × handle the rest.
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 py-8 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-line bg-paper shadow-lift"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-line px-4 py-3">
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-semibold text-ink">{title}</div>
            {subtitle ? <div className="mt-0.5 truncate text-[11.5px] text-faint">{subtitle}</div> : null}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {actions.slice(0, 3).map((a, i) => (
              <ActionButton key={`${a.label}-${i}`} action={a} onAfter={a.href ? undefined : onClose} />
            ))}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="ml-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-faint transition-colors hover:bg-canvas hover:text-ink"
            >
              <X className="h-4 w-4" strokeWidth={2} />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto bg-canvas">{children}</div>
      </div>
    </div>
  );
}
