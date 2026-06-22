"use client";

import Link from "next/link";
import {
  HelpCircle,
  Search,
  BookOpen,
  Mail,
  Activity,
  Settings,
  Users2,
  ChevronUp,
} from "lucide-react";
import { TYPE } from "@/lib/type-scale";
import { CHANGELOG } from "@/lib/changelog";
import { Menu, MenuButton, MenuItems } from "./Menu";

/**
 * Bottom-left help & resources menu (WEB-82). Built on the Menu primitive
 * (CLAUDE.md #10) — opens upward, dismissible, exclusive, closes on select.
 */
const ITEMS = [
  { label: "Search help", icon: Search, href: "#" },
  { label: "Docs", icon: BookOpen, href: "#" },
  { label: "Contact us", icon: Mail, href: "mailto:support@tradepals.co" },
  { label: "TradePals status", icon: Activity, href: "#" },
  { label: "Settings", icon: Settings, href: "/dashboard/settings" },
  { label: "Community", icon: Users2, href: "#" },
];

export default function HelpMenu() {
  return (
    <Menu>
      <MenuButton
        className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 ${TYPE.item} text-muted hover:bg-paper hover:text-ink`}
      >
        {(open) => (
          <>
            <HelpCircle size={14} strokeWidth={2} className="shrink-0" />
            <span className="flex-1 text-left">Help &amp; resources</span>
            <ChevronUp
              className={`h-3.5 w-3.5 text-faint transition-transform ${open ? "rotate-180" : ""}`}
            />
          </>
        )}
      </MenuButton>

      <MenuItems side="top" align="start" width={256}>
        {ITEMS.map(({ label, icon: Icon, href }) => (
          <Link
            key={label}
            href={href}
            className={`flex items-center gap-3 whitespace-nowrap px-4 py-2.5 ${TYPE.item} text-muted hover:bg-canvas hover:text-ink`}
          >
            <Icon className="h-4 w-4" strokeWidth={2} /> {label}
          </Link>
        ))}

        {/* What's new — 3 latest updates inline under a splitter (WEB-122) */}
        <div className="mt-1 border-t border-line px-4 pb-3 pt-2.5">
          <p className="pb-1.5 text-[12px] font-medium text-faint">What&apos;s new</p>
          <div className="space-y-2">
            {CHANGELOG.slice(0, 3).map((e) => (
              <div key={e.date}>
                <p className="text-[11px] text-faint">{e.date}</p>
                <p className="text-[13px] leading-snug text-ink">{e.title}</p>
              </div>
            ))}
          </div>
        </div>
      </MenuItems>
    </Menu>
  );
}
