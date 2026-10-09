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

export default function Breadcrumb({ items }: { items: Crumb[] }) {
  const pathname = usePathname();

  // Phones and tablets: a plain page title, like a native app — the last crumb, big,
  // with a back arrow to the nearest parent that has a page (Jobs › a job). Section
  // labels with no page ("Workspace") are left out; the tab bar does that job.
  const current = items[items.length - 1];
  const parent = [...items.slice(0, -1)].reverse().find((c) => c.href);
  const mobile = (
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
      <span className="truncate text-[28px] font-bold leading-tight tracking-[-0.02em] text-ink">{current?.label}</span>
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
