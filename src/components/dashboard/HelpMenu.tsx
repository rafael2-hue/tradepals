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
  Megaphone,
  ChevronUp,
} from "lucide-react";
import { TYPE } from "@/lib/type-scale";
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
  { label: "What's new", icon: Megaphone, href: "#" },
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
      </MenuItems>
    </Menu>
  );
}
