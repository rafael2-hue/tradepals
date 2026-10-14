"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Bell, Briefcase, FolderKanban, Mail, Megaphone, Package, Receipt, StickyNote, X } from "@/lib/icons";
import { CHANGELOG } from "@/lib/changelog";
import {
  getNotificationsFeed,
  markNotificationRead,
  type NotificationItem,
  type NotificationKind,
} from "@/app/dashboard/notifications-actions";
import { useUnread } from "./useUnread";
import Tip from "./Tip";

/**
 * The bell, and the notifications panel it opens (founder, 9 Oct 2026, after Square):
 * a panel from the right over a dimmed page, a round close, "Notifications", and two
 * tabs. Account lists what the bell counts — unread emails, alerts (notes, a job
 * assigned to you, project comments, an invoice paid) and conversations with unread
 * messages — each opening where it belongs; What's new is the changelog. Nothing
 * unread: "You're up to date!".
 *
 * `variant` sizes the bell for where it sits: the sidebar's bottom row, the phone's
 * bottom bar, or the phone menu's top row. The panel is portalled to <body>, so it
 * keeps the page's colours even when the bell sits in the black frame.
 */
export default function NotificationsButton({
  variant = "sidebar",
  tipSide = "top",
  tipAlign = "center",
}: {
  variant?: "sidebar" | "bar" | "menu";
  tipSide?: "top" | "bottom" | "right";
  tipAlign?: "center" | "start" | "end";
}) {
  const unread = useUnread();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  const size =
    variant === "sidebar" ? "h-9 w-9" : variant === "menu" ? "h-12 w-12" : "h-11 w-11";
  const icon = variant === "sidebar" ? 18 : 25;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        className={`group/tip relative flex ${size} shrink-0 items-center justify-center rounded-full text-ink transition-colors hover:bg-paper active:bg-paper`}
      >
        <span className="relative flex">
          <Bell size={icon} weight="regular" />
          {unread > 0 ? (
            <span className="absolute -right-1.5 -top-1.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-red-600 px-1 text-[10.5px] font-semibold leading-none text-white">
              {unread > 9 ? "9+" : unread}
            </span>
          ) : null}
        </span>
        {variant === "sidebar" ? <Tip label="Notifications" side={tipSide} align={tipAlign} /> : null}
      </button>
      {open ? <NotificationsPanel onClose={close} /> : null}
    </>
  );
}

function NotificationsPanel({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<"account" | "new">("account");
  const [items, setItems] = useState<NotificationItem[] | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    let live = true;
    getNotificationsFeed()
      .then((r) => live && setItems(r))
      .catch(() => live && setItems([]));
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      live = false;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  if (!mounted) return null;
  return createPortal(
    <div className="fixed inset-0 z-[70]">
      <div className="absolute inset-0 bg-black/30 motion-safe:animate-[fadeIn_150ms_ease-out]" aria-hidden onClick={onClose} />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Notifications"
        className="absolute inset-y-0 right-0 flex w-full flex-col bg-paper shadow-lift sm:w-[440px] sm:rounded-l-2xl motion-safe:animate-[panel-in_200ms_ease-out]"
      >
        <header className="relative flex h-[76px] shrink-0 items-center justify-center px-6 pt-[env(safe-area-inset-top)]">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute left-5 flex h-11 w-11 items-center justify-center rounded-full bg-ink/5 text-ink transition-colors hover:bg-ink/10"
          >
            <X size={20} weight="regular" />
          </button>
          <h2 className="text-[18px] font-semibold text-ink">Notifications</h2>
        </header>

        <div className="px-6">
          <div role="tablist" aria-label="Notifications" className="flex rounded-full bg-ink/5 p-1">
            {([
              ["account", "Account"],
              ["new", "What's new"],
            ] as const).map(([k, label]) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={tab === k}
                onClick={() => setTab(k)}
                className={`h-10 flex-1 rounded-full text-[14px] font-medium transition-colors ${
                  tab === k ? "bg-paper text-ink shadow-button" : "text-ink hover:bg-ink/5"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-6">
          {tab === "account" ? (
            items === null ? (
              <p className="pt-10 text-center text-[13px] text-faint">Loading…</p>
            ) : items.length === 0 ? (
              <UpToDate />
            ) : (
              <>
                <ul className="-mx-2 space-y-0.5">
                  {items.map((n) => (
                    <li key={n.key}>
                      <Link
                        href={n.href}
                        onClick={() => {
                          if (n.notificationId) void markNotificationRead(n.notificationId);
                          onClose();
                        }}
                        className="flex gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-ink/5 active:bg-ink/10"
                      >
                        <KindIcon kind={n.kind} />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline justify-between gap-3">
                            <span className="truncate text-[14px] font-semibold text-ink">{n.title}</span>
                            <span className="shrink-0 text-[12px] text-faint">{n.when}</span>
                          </span>
                          <span className="mt-0.5 line-clamp-2 text-[13px] text-muted">{n.preview}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <Link
                  href="/dashboard/inbox"
                  onClick={onClose}
                  className="mt-4 flex h-10 items-center justify-center rounded-full text-[14px] font-medium text-ink transition-colors hover:bg-ink/5"
                >
                  Open Inbox
                </Link>
              </>
            )
          ) : (
            <ol className="space-y-5">
              {CHANGELOG.map((e) => (
                <li key={e.date + e.title} className="flex gap-3">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-ink" aria-hidden />
                  <div>
                    <p className="text-[12px] text-faint">{e.date}</p>
                    <p className="mt-0.5 text-[14px] font-medium text-ink">{e.title}</p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
      </aside>
    </div>,
    document.body,
  );
}

/** What an item is, at a glance: the Gmail mark for email, otherwise a neutral icon. */
function KindIcon({ kind }: { kind: NotificationKind }) {
  const Icon =
    kind === "note" ? StickyNote : kind === "assigned" ? Briefcase : kind === "comment" ? FolderKanban : kind === "paid" ? Receipt : kind === "parts" ? Package : kind === "message" ? Mail : Bell;
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink/5 text-ink" aria-hidden>
      {kind === "email" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src="/icons/google.svg" alt="" className="h-4 w-4" />
      ) : (
        <Icon className="h-4 w-4" />
      )}
    </span>
  );
}

function UpToDate() {
  return (
    <div className="flex flex-col items-center pt-8 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-muted/60 text-muted">
        <Megaphone size={26} weight="regular" />
      </span>
      <p className="mt-3 text-[13px] font-medium text-muted">You&apos;re up to date!</p>
    </div>
  );
}
