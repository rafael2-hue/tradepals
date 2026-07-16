"use client";

import Link from "next/link";
import {
  Inbox,
  Calendar,
  Toolbox,
  CraneTower,
  Contact,
  Screwdriver,
  ShieldCheck,
  Folder,
  Star,
  Search,
  HelpCircle,
  Sparkles,
} from "@/lib/icons";
import { TYPE } from "@/lib/type-scale";
import Avatar from "@/components/dashboard/Avatar";

/**
 * MOCK-ONLY app frame (WEB-444 — founder review of the redesigned Job detail).
 * A faithful, static rendition of <AppShell>: the grey gutter + a non-interactive
 * sidebar + the one persistent white canvas. Not wired to auth/data — it exists so
 * the redesigned job page can be reviewed in real app context without logging in.
 * Delete once the redesign is signed off.
 */
const NAV_ITEM =
  "flex items-center gap-2.5 rounded-lg px-2 py-1.5 " + TYPE.navItem + " transition-colors";

function NavRow({
  icon: Icon,
  label,
  active = false,
}: {
  icon: typeof Inbox;
  label: string;
  active?: boolean;
}) {
  return (
    <span className={`${NAV_ITEM} ${active ? "bg-line text-ink" : "text-muted hover:bg-line hover:text-ink"} cursor-default`}>
      <Icon size={15} strokeWidth={2} className="shrink-0" />
      <span>{label}</span>
    </span>
  );
}

export default function MockShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-screen overflow-hidden bg-canvas">
      {/* Sidebar — on the grey, outside the canvas (rule #1). Static. */}
      <div className="relative hidden w-[248px] shrink-0 lg:block">
        <div className="flex h-full flex-col">
          <div className="flex items-center gap-1 px-3 pt-4">
            <div className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-1.5">
              <Avatar name="Voltway Electrical" size="sm" />
              <span className={`min-w-0 truncate ${TYPE.trigger} text-ink`}>Voltway Electrical</span>
            </div>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg text-muted">
              <Search className="h-4 w-4" />
            </span>
          </div>

          <div className="mt-1 flex-1 overflow-y-auto pb-2">
            <nav className="flex flex-col gap-0.5 px-3">
              <NavRow icon={Inbox} label="Inbox" />
              <NavRow icon={Calendar} label="Schedule" />
              <NavRow icon={Star} label="Favorites" />

              <div className={`mt-3 flex items-center justify-between px-2 pb-1 ${TYPE.navSection} text-faint`}>
                <span>Workspace</span>
              </div>
              <NavRow icon={Toolbox} label="Jobs" active />
              <NavRow icon={CraneTower} label="Projects" />
              <NavRow icon={Contact} label="Customers" />
              <NavRow icon={Screwdriver} label="Tools" />
              <NavRow icon={ShieldCheck} label="Certificates" />
              <NavRow icon={Folder} label="Document Folder" />
            </nav>
          </div>

          <div className="shrink-0 px-3 pt-2 pb-4">
            <span className={`${NAV_ITEM} text-muted cursor-default`}>
              <HelpCircle size={15} strokeWidth={2} className="shrink-0" />
              <span>Help &amp; resources</span>
            </span>
          </div>
        </div>
      </div>

      {/* Canvas area — one fixed rounded white canvas; extra bottom gutter for the Ask pill. */}
      <div className="relative min-w-0 flex-1 overflow-hidden p-2 pb-16 sm:p-3 sm:pb-16">
        <main className="h-full overflow-hidden rounded-2xl bg-paper shadow-soft">{children}</main>

        {/* Ask pill — bottom-right, on the grey, beneath the canvas (rule: nav). Static. */}
        <div className="pointer-events-none absolute bottom-4 right-5 z-30 flex items-center gap-1.5 rounded-full bg-paper px-3.5 py-2 text-[12px] font-medium text-muted shadow-button">
          <Sparkles className="h-3.5 w-3.5" />
          Ask TradePals
        </div>
      </div>
    </div>
  );
}
