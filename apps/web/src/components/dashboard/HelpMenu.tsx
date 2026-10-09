"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  HelpCircle,
  Lightbulb,
  Search,
  BookOpen,
  Mail,
  Activity,
  Settings,
  Users2,
  ChevronUp,
} from "@/lib/icons";
import { TYPE } from "@/lib/type-scale";
import { CHANGELOG } from "@/lib/changelog";
import { Menu, MenuButton, MenuItems } from "./Menu";
import Tip from "./Tip";
import { useSidebarCollapsed } from "./sidebar-context";
import { introFor, SHOW_INTRO_EVENT } from "./FeatureIntro";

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

export default function HelpMenu({ tipSide = "top" }: { tipSide?: "top" | "right" } = {}) {
  const collapsed = useSidebarCollapsed();
  const pathname = usePathname();
  const hasIntro = introFor(pathname) !== null;
  return (
    <Menu>
      <MenuButton
        aria-label="Help & resources"
        className={
          collapsed
            ? "group/tip relative flex h-9 w-9 items-center justify-center rounded-full text-ink transition-colors hover:bg-paper data-[open]:bg-paper"
            : `flex h-[var(--footer-row)] w-full items-center gap-2.5 rounded-xl px-3 ${TYPE.item} text-muted hover:bg-paper hover:text-ink`
        }
      >
        {(open) => (
          <>
            <HelpCircle size={collapsed ? 18 : 14} weight={collapsed ? "regular" : undefined} strokeWidth={2} className="shrink-0" />
            {collapsed ? <Tip label="Help & resources" side={tipSide} /> : null}
            {!collapsed ? (
              <>
                <span className="flex-1 text-left">Help &amp; resources</span>
                <ChevronUp
                  className={`h-3.5 w-3.5 text-faint transition-transform ${open ? "rotate-180" : ""}`}
                />
              </>
            ) : null}
          </>
        )}
      </MenuButton>

      {/* Collapsed rail: portal to <body> so the panel escapes the rail's
          `transform` containing block — full readable width, anchored to the
          trigger, opening upward. Expanded stays non-portal (unchanged). */}
      <MenuItems side="top" align="start" width={300} portal={collapsed}>
        {/* Brings back this page's first-visit intro (FeatureIntro.tsx). */}
        {hasIntro ? (
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event(SHOW_INTRO_EVENT))}
            className={`flex w-full items-center gap-3 whitespace-nowrap px-4 py-2.5 text-left ${TYPE.item} text-muted hover:bg-canvas hover:text-ink`}
          >
            <Lightbulb className="h-4 w-4" strokeWidth={2} /> How this page works
          </button>
        ) : null}
        {ITEMS.map(({ label, icon: Icon, href }) => (
          <Link
            key={label}
            href={href}
            className={`flex items-center gap-3 whitespace-nowrap px-4 py-2.5 ${TYPE.item} text-muted hover:bg-canvas hover:text-ink`}
          >
            <Icon className="h-4 w-4" strokeWidth={2} /> {label}
          </Link>
        ))}

        {/* What's new — 3 latest updates as a timeline under a splitter (WEB-122/126) */}
        <div className="mt-1 border-t border-line px-4 pb-3 pt-3">
          <p className="pb-2 text-[12px] font-medium text-faint">What&apos;s new</p>
          {CHANGELOG.slice(0, 3).map((e, i, arr) => (
            <div key={e.date} className="flex gap-2.5">
              {/* dotted timeline rail + filled marker */}
              <div className="flex flex-col items-center">
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-ink" />
                {i < arr.length - 1 ? (
                  <span className="my-0.5 w-px flex-1 border-l border-dashed border-line" />
                ) : null}
              </div>
              <div className="pb-3 last:pb-0">
                <p className="truncate text-[13px] leading-snug text-ink">{e.title}</p>
                <p className="mt-0.5 text-[11px] text-faint">{e.date}</p>
              </div>
            </div>
          ))}
        </div>
      </MenuItems>
    </Menu>
  );
}
