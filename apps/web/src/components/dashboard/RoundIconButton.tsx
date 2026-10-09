"use client";

import Link from "next/link";
import type { LucideIcon } from "@/lib/icons";
import Tip from "./Tip";

/**
 * Round action button for the page header (WEB-110): just the icon, with a light
 * grey circle on hover (founder, 9 Oct 2026). Renders a link (href) or a button.
 */
export default function RoundIconButton({
  icon: Icon,
  label,
  href,
  onClick,
  active = false,
}: {
  icon: LucideIcon;
  label: string;
  href?: string;
  onClick?: () => void;
  active?: boolean;
}) {
  const cls = `group/tip relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-ink/5 hover:text-ink ${
    active ? "text-ink" : "text-muted"
  }`;
  const inner = <Icon className="h-4 w-4" strokeWidth={2} />;
  return href ? (
    <Link href={href} aria-label={label} className={cls}>
      {inner}
      <Tip label={label} align="end" />
    </Link>
  ) : (
    <button type="button" onClick={onClick} aria-label={label} className={cls}>
      {inner}
      <Tip label={label} align="end" />
      {active ? <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-ink" /> : null}
    </button>
  );
}
