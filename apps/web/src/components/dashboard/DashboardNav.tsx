"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_HEADINGS, primaryNav, toolsNav, workspaceNav, type NavItem } from "@/lib/nav";
import { TYPE } from "@/lib/type-scale";
import { createClient } from "@/lib/supabase/client";
import { listGmail } from "@/app/dashboard/inbox/gmail-actions";
import { INBOX_UNREAD_EVENT, signalInboxUnread, type InboxUnreadDetail } from "@/lib/inbox-events";
import NavBadge from "./NavBadge";
import { useAuth } from "./AuthProvider";
import SettingsNav from "./SettingsNav";
import { useSidebarCollapsed } from "./sidebar-context";

/**
 * The control-center sidebar nav (WEB-82), laid out like Square's: two headed sections
 * (founder, 10 Oct 2026) — "Day to day" (Inbox · Schedule · Capture · Invoice, in the
 * order a job happens) and "Records" (Customers · Jobs · Projects) — then More tools
 * on its own. The collapsed rail has no room for headings, so a thin line separates
 * them there. In Settings (WEB-118) the whole sidebar swaps to the Admin & tools list
 * with a "back to workspace". Only tabs the account's tier + role can see render
 * (lib/nav.ts).
 */
const SETTINGS_PREFIXES = [
  "/dashboard/settings",
  "/dashboard/money",
  "/dashboard/reporting",
  "/dashboard/team",
  "/dashboard/ai-training",
  "/dashboard/integrations",
  "/dashboard/developers",
  "/dashboard/network",
  "/dashboard/certificates/templates",
];

// Unique realtime channel name per subscription instance — a stable name returns an
// already-subscribed channel on re-mount (StrictMode/HMR), which throws on `.on()`.
let notifChannelSeq = 0;

export default function DashboardNav() {
  const pathname = usePathname();
  const { ctx } = useAuth();
  const collapsed = useSidebarCollapsed();

  // Unread badge on Inbox (WEB-182) — unread notes + inbound emails. Notes are a
  // cheap count (refetched on every navigation); email is the heavier Gmail fetch
  // (once on mount). Both refresh when the Inbox signals a change (read / reply /
  // refresh) so the badge clears as things are read.
  const [notesUnread, setNotesUnread] = useState(0);
  const [emailUnread, setEmailUnread] = useState(0);
  const unread = notesUnread + emailUnread;

  // Per-recipient unread (WEB-268) — count THIS user's unread notifications (job
  // notes / replies / project comments / assignments). RLS scopes rows to the
  // recipient, so no per-user filter is needed here.
  const refetchNotes = useCallback(async () => {
    const supabase = createClient();
    const { count } = await supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .is("read_at", null);
    setNotesUnread(count ?? 0);
  }, []);

  const refetchEmail = useCallback(async () => {
    const r = await listGmail();
    const n = r.ok ? (r.messages ?? []).filter((m) => m.unread).length : 0;
    setEmailUnread(n);
    // Every bell counts the same email (the phone's too — this nav is mounted there,
    // just hidden), so the badge and the notifications panel agree.
    signalInboxUnread(n);
  }, []);

  useEffect(() => {
    void refetchNotes();
  }, [pathname, refetchNotes]);

  useEffect(() => {
    void refetchEmail();
    const onChange = (e: Event) => {
      const detail = (e as CustomEvent<InboxUnreadDetail>).detail;
      void refetchNotes();
      if (detail && typeof detail.emailUnread === "number") setEmailUnread(detail.emailUnread);
      else void refetchEmail();
    };
    window.addEventListener(INBOX_UNREAD_EVENT, onChange);
    return () => window.removeEventListener(INBOX_UNREAD_EVENT, onChange);
  }, [refetchNotes, refetchEmail]);

  // Live badge (WEB-268/270) — a new notification (or marking them read) for this
  // user updates the red circle within ~1s, no navigation.
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase.channel(`notif-${ctx.userId}-${++notifChannelSeq}`);
    channel
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications", filter: `recipient_id=eq.${ctx.userId}` },
        () => void refetchNotes(),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [ctx.userId, refetchNotes]);

  // WEB-118 / WEB-174 — Settings swaps the sidebar to the grouped, searchable
  // settings navigation.
  if (SETTINGS_PREFIXES.some((p) => pathname.startsWith(p))) {
    return <SettingsNav />;
  }

  const sections = [
    { heading: NAV_HEADINGS.primary as string | null, items: primaryNav(ctx) },
    { heading: NAV_HEADINGS.workspace as string | null, items: workspaceNav(ctx) },
    { heading: null, items: toolsNav(ctx) },
  ].filter((s) => s.items.length > 0);
  return (
    <nav className={collapsed ? "flex flex-col items-center gap-1 px-2" : "flex flex-col px-3"}>
      {sections.map((s, i) => (
        <div key={s.heading ?? "tools"} className={collapsed ? "contents" : `flex flex-col gap-0.5 ${i ? "mt-5" : ""}`}>
          {collapsed ? (
            i ? <div aria-hidden className="my-2 h-px w-6 bg-line" /> : null
          ) : s.heading ? (
            <p className={`px-2.5 pb-1 ${TYPE.navSection} text-faint`}>{s.heading}</p>
          ) : null}
          {s.items.map((item) => (
            <NavLink
              key={item.href}
              item={item}
              pathname={pathname}
              badge={item.href === "/dashboard/inbox" ? unread : 0}
            />
          ))}
        </div>
      ))}
    </nav>
  );
}

function NavLink({ item, pathname, badge = 0 }: { item: NavItem; pathname: string; badge?: number }) {
  const collapsed = useSidebarCollapsed();
  const { href, label, icon: Icon } = item;
  if (item.comingSoon) {
    if (collapsed) {
      return (
        <div
          aria-disabled="true"
          title={label}
          className="flex h-9 w-9 cursor-default select-none items-center justify-center rounded-full text-faint"
        >
          <Icon size={18} weight="regular" className="shrink-0" />
        </div>
      );
    }
    return (
      <div
        aria-disabled="true"
        title={label}
        className={`flex cursor-default select-none items-center gap-3 rounded-lg px-2.5 py-2 ${TYPE.navItem} text-faint`}
      >
        <Icon size={18} weight="regular" className="shrink-0" />
        <span>{label}</span>
      </div>
    );
  }
  const active = href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(item.match ?? href);
  if (collapsed) {
    return (
      <Link
        href={href}
        title={label}
        aria-label={label}
        className={`relative flex h-9 w-9 items-center justify-center rounded-full text-ink transition-colors ${
          active ? "bg-line" : "hover:bg-paper"
        }`}
      >
        <Icon size={18} weight="regular" className="shrink-0" />
        {/* Unread → a small dot in the corner (the full count doesn't fit the rail). */}
        {badge > 0 ? (
          <span
            aria-label={`${badge} unread`}
            className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-red-500"
          />
        ) : null}
      </Link>
    );
  }
  return (
    <Link
      href={href}
      className={`flex items-center gap-3 rounded-lg px-2.5 py-2 ${TYPE.navItem} text-ink transition-colors ${
        active ? "bg-line" : "hover:bg-paper"
      }`}
    >
      <Icon size={18} weight="regular" className="shrink-0" />
      <span>{label}</span>
      <NavBadge count={badge} />
    </Link>
  );
}
