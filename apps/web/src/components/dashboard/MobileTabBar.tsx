"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, useTransition } from "react";
import { usePathname } from "next/navigation";
import { Bell, ChatCircleText, Check, ChevronDown, HelpCircle, List, Loader2, Settings, User, X } from "@/lib/icons";
import { submitFeedback } from "@/app/dashboard/feedback/actions";
import { primaryNav, settingsGroups, workspaceNav, type NavItem } from "@/lib/nav";
import { createClient } from "@/lib/supabase/client";
import { INBOX_UNREAD_EVENT, type InboxUnreadDetail } from "@/lib/inbox-events";
import { useAuth } from "./AuthProvider";
import GlobalSearch from "./GlobalSearch";

/**
 * Phones and tablets (below `lg`): the nav, after Square's (founder, 5 Oct 2026).
 *
 *   bottom bar   ☰ and the page you're on, on the left; the bell (Inbox) on the right.
 *   the menu     ☰ opens it full screen: close, then search · inbox · help · profile
 *                along the top, the business, and one list of the app with an icon
 *                per row. Settings opens out in place.
 *
 * Desktop keeps the sidebar; everything here is lg:hidden.
 */

/** The public demo mirrors /dashboard under /demo. */
function livePath(pathname: string): string {
  return pathname.replace(/^\/demo(?=\/|$)/, "/dashboard");
}

function useUnread(): number {
  const pathname = usePathname();
  const [notes, setNotes] = useState(0);
  const [email, setEmail] = useState(0);
  const refetch = useCallback(async () => {
    const supabase = createClient();
    const { count } = await supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null);
    setNotes(count ?? 0);
  }, []);
  useEffect(() => {
    void refetch();
  }, [pathname, refetch]);
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<InboxUnreadDetail>).detail;
      void refetch();
      if (d && typeof d.emailUnread === "number") setEmail(d.emailUnread);
    };
    window.addEventListener(INBOX_UNREAD_EVENT, on);
    return () => window.removeEventListener(INBOX_UNREAD_EVENT, on);
  }, [refetch]);
  return notes + email;
}

/** The label of the page you're on, for the bar. */
function currentLabel(path: string, items: NavItem[], settings: { href: string; label: string }[]): string {
  const all = [...items, ...settings].sort((a, b) => b.href.length - a.href.length);
  const hit = all.find((i) => path === i.href || path.startsWith(`${i.href}/`));
  if (hit) return hit.label;
  if (path.startsWith("/dashboard/settings")) return "Settings";
  if (path.startsWith("/dashboard/door")) return "Door sign-ups";
  return "Menu";
}

function Badge({ n }: { n: number }) {
  if (n <= 0) return null;
  return (
    <span className="absolute -right-2 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-semibold leading-none text-white">
      {n > 9 ? "9+" : n}
    </span>
  );
}

export default function MobileTabBar() {
  const pathname = usePathname();
  const path = livePath(pathname);
  const { ctx } = useAuth();
  const unread = useUnread();
  const [open, setOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  // Close on navigation and on Escape.
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    document.documentElement.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = "";
    };
  }, [open]);

  const items = [...primaryNav(ctx), ...workspaceNav(ctx)].filter((i) => !i.comingSoon);
  const settings = settingsGroups(ctx).flatMap((g) => g.items);
  const label = currentLabel(path, items, settings);
  const isActive = (href: string) => path === href || path.startsWith(`${href}/`);
  const inSettings = settings.some((s) => isActive(s.href)) || path.startsWith("/dashboard/settings");
  const inboxHref = items.some((i) => i.href === "/dashboard/inbox") ? "/dashboard/inbox" : "/dashboard";

  return (
    <>
      {/* The bar: an in-flow row under the page, never over it. */}
      <nav
        aria-label="Primary"
        className="app-frame flex shrink-0 items-center justify-between border-t border-line bg-frame pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          aria-expanded={open}
          className="flex h-[58px] min-w-0 flex-1 items-center gap-4 pl-5 pr-3 text-left text-ink"
        >
          <List size={26} weight="regular" className="shrink-0" />
          <span className="truncate text-[17px] font-medium">{label}</span>
        </button>
        <Link href={inboxHref} aria-label={unread ? `Inbox, ${unread} unread` : "Inbox"} className="flex h-[58px] items-center px-5 text-ink">
          <span className="relative">
            <Bell size={25} weight="regular" />
            <Badge n={unread} />
          </span>
        </Link>
      </nav>

      {/* The menu: full screen. */}
      {open ? (
        <div role="dialog" aria-modal="true" aria-label="Menu" className="app-frame fixed inset-0 z-40 flex flex-col bg-frame lg:hidden motion-safe:animate-[fadeIn_120ms_ease-out]">
          <div className="flex shrink-0 items-center gap-1 border-b border-line px-3 pb-2 pt-[calc(0.5rem+env(safe-area-inset-top))]">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close menu"
              className="flex h-12 w-12 items-center justify-center rounded-full text-ink hover:bg-canvas"
            >
              <X size={24} weight="regular" />
            </button>
            <div className="ml-auto flex items-center gap-1">
              <GlobalSearch large />
              <Link href={inboxHref} aria-label="Inbox" className="flex h-12 w-12 items-center justify-center rounded-full text-ink hover:bg-canvas">
                <span className="relative">
                  <Bell size={24} weight="regular" />
                  <Badge n={unread} />
                </span>
              </Link>
              <Link href="/support" aria-label="Help" className="flex h-12 w-12 items-center justify-center rounded-full text-ink hover:bg-canvas">
                <HelpCircle size={24} weight="regular" />
              </Link>
              <Link href="/dashboard/settings/profile" aria-label="Profile" className="flex h-12 w-12 items-center justify-center rounded-full text-ink hover:bg-canvas">
                <User size={24} weight="regular" />
              </Link>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-4">
            <Link
              href="/dashboard/settings/profile"
              className="flex items-center gap-4 rounded-xl border border-line px-5 py-4 text-ink"
            >
              <User size={24} weight="regular" className="shrink-0" />
              <span className="truncate text-[17px] font-medium">{ctx.businessName || "Your business"}</span>
            </Link>

            <ul className="mt-4 space-y-0.5">
              {items.map((item) => {
                const Icon = item.icon;
                const on = isActive(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={on ? "page" : undefined}
                      className={`flex h-12 items-center gap-4 rounded-lg px-4 text-[17px] font-medium text-ink ${on ? "bg-canvas" : "hover:bg-canvas"}`}
                    >
                      <Icon size={24} weight="regular" className="shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  </li>
                );
              })}
              <li>
                <button
                  type="button"
                  onClick={() => setSettingsOpen((o) => !o)}
                  aria-expanded={settingsOpen || inSettings}
                  className="flex h-12 w-full items-center gap-4 rounded-lg px-4 text-left text-[17px] font-medium text-ink hover:bg-canvas"
                >
                  <Settings size={24} weight="regular" className="shrink-0" />
                  <span className="flex-1">Settings</span>
                  <ChevronDown size={18} weight="regular" className={`text-muted transition-transform ${settingsOpen || inSettings ? "rotate-180" : ""}`} />
                </button>
                {settingsOpen || inSettings ? (
                  <ul className="mt-0.5 space-y-0.5">
                    {settings.map((s) => {
                      const on = isActive(s.href);
                      return (
                        <li key={s.href}>
                          <Link
                            href={s.href}
                            aria-current={on ? "page" : undefined}
                            className={`flex h-12 items-center rounded-lg pl-14 pr-4 text-[17px] font-medium text-ink ${on ? "bg-canvas" : "hover:bg-canvas"}`}
                          >
                            {s.label}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setFeedbackOpen(true);
                  }}
                  className="flex h-12 w-full items-center gap-4 rounded-lg px-4 text-left text-[17px] font-medium text-ink hover:bg-canvas"
                >
                  <ChatCircleText size={24} weight="regular" className="shrink-0" />
                  <span>Send feedback</span>
                </button>
              </li>
            </ul>
          </div>
        </div>
      ) : null}

      {feedbackOpen ? <FeedbackSheet pagePath={pathname} onClose={() => setFeedbackOpen(false)} /> : null}
    </>
  );
}

/** Phones: report a problem or an idea from wherever you are (stored + emailed, WEB-197). */
function FeedbackSheet({ pagePath, onClose }: { pagePath: string; onClose: () => void }) {
  const [kind, setKind] = useState<"issue" | "idea">("issue");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, start] = useTransition();

  function send() {
    setError(null);
    start(async () => {
      const r = await submitFeedback({ type: kind, message, pageUrl: pagePath });
      if (r.error) setError(r.error);
      else setSent(true);
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/30 lg:hidden" onClick={onClose}>
      <div
        role="dialog"
        aria-label="Send feedback"
        onClick={(e) => e.stopPropagation()}
        className="w-full rounded-t-2xl bg-paper px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-4 motion-safe:animate-[capture-sheet-up_220ms_ease-out]"
      >
        <div className="flex items-center justify-between">
          <p className="text-[20px] font-bold text-ink">{sent ? "Thank you" : "Send feedback"}</p>
          <button type="button" onClick={onClose} aria-label="Close" className="flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-canvas">
            <X size={22} weight="regular" />
          </button>
        </div>
        {sent ? (
          <div className="pb-4 pt-2">
            <p className="flex items-center gap-2 text-[16px] text-muted">
              <Check size={18} className="text-green-600" /> We&apos;ve got it and we&apos;ll be in touch.
            </p>
            <button type="button" onClick={onClose} className="mt-6 h-12 w-full rounded-xl bg-ink text-[16px] font-semibold text-paper">
              Done
            </button>
          </div>
        ) : (
          <>
            <div className="mt-3 flex gap-2">
              {(["issue", "idea"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={kind === k}
                  onClick={() => setKind(k)}
                  className={`h-10 rounded-lg border px-4 text-[15px] font-medium ${kind === k ? "border-ink bg-ink text-paper" : "border-line text-ink"}`}
                >
                  {k === "issue" ? "Something's wrong" : "An idea"}
                </button>
              ))}
            </div>
            <textarea
              autoFocus
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={kind === "issue" ? "What happened, and what did you expect?" : "What would make TradePals better?"}
              className="mt-4 w-full rounded-xl border border-line bg-canvas px-4 py-3 text-[16px] text-ink outline-none focus:border-ink/30 focus:bg-paper"
            />
            {error ? <p className="mt-2 text-[14px] text-red-600">{error}</p> : null}
            <button
              type="button"
              onClick={send}
              disabled={pending || !message.trim()}
              className="mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-ink text-[16px] font-semibold text-paper disabled:opacity-50"
            >
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Send
            </button>
          </>
        )}
      </div>
    </div>
  );
}
