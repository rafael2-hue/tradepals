"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { DotsThree } from "@/lib/icons";
import { primaryNav, workspaceNav } from "@/lib/nav";
import { createClient } from "@/lib/supabase/client";
import { INBOX_UNREAD_EVENT, type InboxUnreadDetail } from "@/lib/inbox-events";
import { useAuth } from "./AuthProvider";

/**
 * Mobile / tablet bottom tab bar (below `lg`, incl. iPad portrait). A native-app
 * style icon-only tab bar pinned to the bottom of the screen — it replaces the old
 * top-left hamburger as the primary narrow-screen nav. The first few visible
 * destinations sit in the bar; "More" opens the full drawer (all nav + profile +
 * search + help). Desktop is unchanged — it keeps the in-flow sidebar (`lg:block`).
 */
export default function MobileTabBar({ onMore }: { onMore: () => void }) {
  const pathname = usePathname();
  const { ctx } = useAuth();

  // Unread dot on Inbox — mirrors the sidebar badge (notifications + inbound email)
  // but as a dot only; a full count doesn't belong on a native-style tab bar.
  const [notesUnread, setNotesUnread] = useState(0);
  const [emailUnread, setEmailUnread] = useState(0);
  const unread = notesUnread + emailUnread;

  const refetchNotes = useCallback(async () => {
    const supabase = createClient();
    const { count } = await supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .is("read_at", null);
    setNotesUnread(count ?? 0);
  }, []);

  useEffect(() => {
    void refetchNotes();
  }, [pathname, refetchNotes]);

  useEffect(() => {
    const onChange = (e: Event) => {
      const detail = (e as CustomEvent<InboxUnreadDetail>).detail;
      void refetchNotes();
      if (detail && typeof detail.emailUnread === "number") setEmailUnread(detail.emailUnread);
    };
    window.addEventListener(INBOX_UNREAD_EVENT, onChange);
    return () => window.removeEventListener(INBOX_UNREAD_EVENT, onChange);
  }, [refetchNotes]);

  // First N visible destinations (skip coming-soon) fill the bar; the rest live in
  // the drawer behind "More". Access is respected via the shared nav selectors.
  const items = [...primaryNav(ctx), ...workspaceNav(ctx)].filter((i) => !i.comingSoon).slice(0, 4);

  return (
    <nav
      aria-label="Primary"
      // In-flow row at the very bottom (a flex sibling below the canvas in AppShell),
      // NOT a fixed overlay — so the white square's bottom always sits above the icons.
      // Surfaceless: no background of its own, so the icons sit on the app background.
      // The extra bottom padding lifts the icons up a touch off the very bottom edge.
      className="flex shrink-0 items-stretch border-t border-line bg-paper pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      {items.map((item) => {
        // The public demo mirrors /dashboard under /demo.
        const path = pathname.replace(/^\/demo(?=\/|$)/, "/dashboard");
        const active = item.href === "/dashboard" ? path === "/dashboard" : path.startsWith(item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-label={item.label}
            title={item.label}
            className={`flex flex-1 flex-col items-center justify-center gap-0.5 pb-1.5 pt-2 transition-colors ${
              active ? "text-ink" : "text-faint hover:text-muted"
            }`}
          >
            <span className="relative">
              <Icon size={22} strokeWidth={2} weight={active ? "fill" : "bold"} className="shrink-0" />
              {item.href === "/dashboard/inbox" && unread > 0 ? (
                <span
                  aria-label={`${unread} unread`}
                  className="absolute -right-1.5 -top-1 h-2 w-2 rounded-full bg-red-500"
                />
              ) : null}
            </span>
            <span className={`text-[10.5px] leading-none ${active ? "font-semibold" : "font-medium"}`}>{item.label}</span>
          </Link>
        );
      })}
      <button
        type="button"
        onClick={onMore}
        aria-label="More"
        title="More"
        className="flex flex-1 flex-col items-center justify-center gap-0.5 pb-1.5 pt-2 text-faint transition-colors hover:text-muted"
      >
        <DotsThree size={22} weight="bold" className="shrink-0" />
        <span className="text-[10.5px] font-medium leading-none">More</span>
      </button>
    </nav>
  );
}
