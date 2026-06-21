"use client";

import Link from "next/link";
import { useRef } from "react";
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

/**
 * Bottom-left help & resources menu (WEB-82) — the second corner menu. Opens
 * upward. External/help links are placeholders until their destinations exist.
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
  const ref = useRef<HTMLDetailsElement>(null);
  const close = () => {
    if (ref.current) ref.current.open = false;
  };

  return (
    <details ref={ref} className="group relative">
      <summary className={`flex cursor-pointer list-none items-center gap-2.5 rounded-xl px-3 py-2 ${TYPE.item} text-muted hover:bg-paper hover:text-ink`}>
        <HelpCircle size={14} strokeWidth={2} className="shrink-0" />
        Help &amp; resources
        <ChevronUp className="ml-auto h-3.5 w-3.5 text-faint transition-transform group-open:rotate-180" />
      </summary>

      <div
        onClick={close}
        style={{ bottom: "calc(100% + 4px)", maxHeight: "70vh" }}
        className="absolute left-0 z-50 w-64 overflow-y-auto rounded-2xl border border-line bg-paper shadow-lift"
      >
        {ITEMS.map(({ label, icon: Icon, href }) => (
          <Link
            key={label}
            href={href}
            className={`flex items-center gap-3 whitespace-nowrap px-4 py-2.5 ${TYPE.item} text-muted hover:bg-canvas hover:text-ink`}
          >
            <Icon className="h-[18px] w-[18px]" strokeWidth={2} /> {label}
          </Link>
        ))}
      </div>
    </details>
  );
}
