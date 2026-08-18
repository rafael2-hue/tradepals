"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { CTA, TOP_LINKS } from "@/components/marketing/nav-data";
import { SECTION_SHELL } from "@/components/marketing/Section";

/**
 * The top-bar navigation — four flat links on desktop, one panel on mobile.
 *
 * This replaced the mega-menu on 18 August 2026. The mega-menu carried four
 * outcome groups and a Solutions menu, most of whose links pointed at homepage
 * sections that no longer exist; a hover-opened two-tier menu over a four-page
 * site was also more chrome than the site has content. Flat links need no
 * popover primitive, no hover intent and no outside-click handling on desktop,
 * which is three classes of nav bug that can no longer happen here.
 *
 * The mobile panel still obeys CLAUDE.md #10: it closes on Escape, on
 * outside-click (the backdrop), on select, and on navigation. Only one thing is
 * ever open, because there is only one thing that opens.
 */
export function TopNavLinks() {
  const pathname = usePathname();

  return (
    <nav className="ml-4 hidden items-center gap-1 lg:flex">
      {TOP_LINKS.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          aria-current={pathname === link.href ? "page" : undefined}
          className={
            // Active state is a grey highlight, never blue (CLAUDE.md #2).
            "whitespace-nowrap rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors " +
            (pathname === link.href
              ? "bg-line text-ink"
              : "text-muted hover:bg-line hover:text-ink")
          }
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}

export function MobileNav() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  // Navigation closes it — otherwise the panel survives the route change and
  // covers the page the visitor just asked for.
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={open ? "Close menu" : "Open menu"}
        className="ml-1 flex h-9 w-9 items-center justify-center rounded-lg text-ink transition-colors hover:bg-line lg:hidden"
      >
        <svg viewBox="0 0 20 20" className="h-[18px] w-[18px]" aria-hidden>
          {open ? (
            <path
              d="M5 5l10 10M15 5L5 15"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              fill="none"
            />
          ) : (
            <path
              d="M3 6h14M3 12h14"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              fill="none"
            />
          )}
        </svg>
      </button>

      {open ? (
        <>
          {/* The backdrop is the outside-click target, and it stops click-through
              to the page underneath while the panel is open (#10). */}
          <button
            type="button"
            aria-hidden
            tabIndex={-1}
            onClick={() => setOpen(false)}
            className="fixed inset-0 top-[64px] z-40 cursor-default bg-ink/20 backdrop-blur-sm lg:hidden"
          />
          <div className="absolute inset-x-0 top-[64px] z-50 border-t border-line bg-paper lg:hidden">
            <div className={`${SECTION_SHELL} flex flex-col gap-1 py-4`}>
              {TOP_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className="rounded-lg px-2 py-2.5 text-[15px] font-medium text-ink transition-colors hover:bg-line"
                >
                  {link.label}
                </Link>
              ))}
              <Link
                href={CTA.login.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-2 py-2.5 text-[15px] font-medium text-muted transition-colors hover:bg-line"
              >
                {CTA.login.label}
              </Link>
            </div>
          </div>
        </>
      ) : null}
    </>
  );
}
