"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight } from "@/lib/icons";
import { NAV_ICON } from "@/lib/nav";

/**
 * Breadcrumb — the page identifier (WEB-109 / CLAUDE.md #9). Every segment with a
 * route is clickable and shows its nav icon (resolved by href). The last segment
 * is the current page: it self-links and resolves its icon from the live path, so
 * pages don't need to pass hrefs/icons for it. Section labels (e.g. "Workspace")
 * have no route → plain text.
 */
export type Crumb = { label: string; href?: string };

export default function Breadcrumb({ items, mobileTitle = true }: { items: Crumb[]; mobileTitle?: boolean }) {
  const pathname = usePathname();

  // Phones and tablets: a plain page title, like a native app — the last crumb, with a
  // back arrow to the nearest parent that has a page (Jobs › a job). Section labels with
  // no page ("Workspace") are left out; the tab bar does that job. Founder, 10 Oct 2026:
  // the title is a modest 20px, so the page's buttons fit on the same row beside it.
  const current = items[items.length - 1];
  const parent = [...items.slice(0, -1)].reverse().find((c) => c.href);
  // A record page that heads itself with its own (editable) title asks for just the way
  // back on phones — "‹ Jobs" — so the name isn't said twice.
  const mobile = !mobileTitle ? (
    <div className="flex min-w-0 items-center lg:hidden">
      {parent?.href ? (
        <Link
          href={parent.href}
          className="-ml-2 flex h-9 items-center gap-0.5 rounded-full pl-1 pr-3 text-[16px] font-medium text-ink transition-colors hover:bg-ink/5 active:bg-ink/10"
        >
          <ChevronLeft className="h-5 w-5" />
          {parent.label}
        </Link>
      ) : null}
    </div>
  ) : (
    <div className="flex min-w-0 items-center gap-1 lg:hidden">
      {parent?.href ? (
        <Link
          href={parent.href}
          aria-label={`Back to ${parent.label}`}
          className="-ml-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink hover:bg-ink/5 transition-colors active:bg-ink/10"
        >
          <ChevronLeft className="h-5 w-5" />
        </Link>
      ) : null}
      <span className="truncate text-[20px] font-semibold leading-tight tracking-[-0.01em] text-ink">{current?.label}</span>
    </div>
  );

  return (
    <>
    {mobile}
    <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1.5 text-[12px] text-faint lg:flex">
      {items.map((c, i) => {
        const last = i === items.length - 1;
        const href = c.href ?? (last ? pathname : undefined);
        const Icon = href ? NAV_ICON[href] : undefined;
        const inner = (
          <>
            {Icon ? <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={2} /> : null}
            <span className="truncate">{c.label}</span>
          </>
        );
        return (
          <span key={`${c.label}-${i}`} className="flex min-w-0 items-center gap-1.5">
            {i > 0 ? <ChevronRight className="h-3 w-3 shrink-0" /> : null}
            {href ? (
              <Link
                href={href}
                className={`flex min-w-0 items-center gap-1.5 hover:text-ink ${last ? "text-ink" : ""}`}
              >
                {inner}
              </Link>
            ) : (
              <span className="flex min-w-0 items-center gap-1.5">{inner}</span>
            )}
          </span>
        );
      })}
    </nav>
    </>
  );
}
