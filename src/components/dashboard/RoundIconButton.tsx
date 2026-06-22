"use client";

import Link from "next/link";
import type { LucideIcon } from "lucide-react";

/**
 * Round action button for the page header (WEB-110) — our style: white circle,
 * soft shadow (not a literal Linear copy). Renders a link (href) or a button.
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
  const cls = `relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-paper shadow-button transition-colors hover:text-ink ${
    active ? "text-brand-600" : "text-muted"
  }`;
  const inner = <Icon className="h-4 w-4" strokeWidth={2} />;
  return href ? (
    <Link href={href} title={label} aria-label={label} className={cls}>
      {inner}
    </Link>
  ) : (
    <button type="button" onClick={onClick} title={label} aria-label={label} className={cls}>
      {inner}
      {active ? <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-brand-500" /> : null}
    </button>
  );
}
