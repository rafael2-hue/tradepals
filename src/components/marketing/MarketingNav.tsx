"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { APP_LOGIN_URL, APP_SIGNUP_URL } from "@/lib/links";

/**
 * Sticky marketing nav (WEB-315): condenses on scroll (border + blur + a
 * shorter row), collapses to a disclosure menu on mobile. Get started is
 * the onyx primary — never blue (blue = money only).
 * Pricing joins the nav when the pricing page ships.
 */

const LINKS = [
  { label: "Features", href: "#features" },
  { label: "Security", href: "#security" },
  { label: "Support", href: "/support" },
];

export default function MarketingNav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 transition-all ${
        scrolled
          ? "border-b border-line bg-paper/85 backdrop-blur"
          : "border-b border-transparent bg-paper"
      }`}
    >
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 sm:px-10">
        <a
          href="/"
          className={`flex items-center gap-2.5 transition-all ${scrolled ? "py-2.5" : "py-4"}`}
        >
          <Image
            src="/app-icon.png"
            alt=""
            width={32}
            height={32}
            quality={100}
            priority
            className="h-8 w-8 rounded-[8px]"
          />
          <span className="text-[17px] font-semibold tracking-tight text-ink">TradePals</span>
        </a>

        {/* Desktop */}
        <nav className="hidden items-center gap-7 md:flex">
          {LINKS.map((l) => (
            <a
              key={l.label}
              href={l.href}
              className="text-[14px] font-medium text-muted transition-colors hover:text-ink"
            >
              {l.label}
            </a>
          ))}
          <a
            href={APP_LOGIN_URL}
            className="text-[14px] font-medium text-muted transition-colors hover:text-ink"
          >
            Log in
          </a>
          <a
            href={APP_SIGNUP_URL}
            className="rounded-lg bg-ink px-4 py-2 text-[14px] font-medium text-paper shadow-soft transition-opacity hover:opacity-90"
          >
            Get started
          </a>
        </nav>

        {/* Mobile */}
        <button
          type="button"
          aria-expanded={open}
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen(!open)}
          className="rounded-lg bg-paper p-2 text-ink shadow-button md:hidden"
        >
          <svg viewBox="0 0 20 20" className="h-5 w-5" aria-hidden>
            {open ? (
              <path
                d="M5 5 L15 15 M15 5 L5 15"
                stroke="currentColor"
                strokeWidth={1.5}
                strokeLinecap="round"
              />
            ) : (
              <path
                d="M3 6 H17 M3 10 H17 M3 14 H17"
                stroke="currentColor"
                strokeWidth={1.5}
                strokeLinecap="round"
              />
            )}
          </svg>
        </button>
      </div>

      {open ? (
        <nav className="border-t border-line bg-paper px-6 py-4 md:hidden">
          <div className="flex flex-col gap-1">
            {LINKS.map((l) => (
              <a
                key={l.label}
                href={l.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-2.5 text-[15px] font-medium text-ink hover:bg-canvas"
              >
                {l.label}
              </a>
            ))}
            <a
              href={APP_LOGIN_URL}
              className="rounded-lg px-3 py-2.5 text-[15px] font-medium text-ink hover:bg-canvas"
            >
              Log in
            </a>
            <a
              href={APP_SIGNUP_URL}
              className="mt-2 rounded-lg bg-ink px-4 py-3 text-center text-[15px] font-medium text-paper"
            >
              Get started
            </a>
          </div>
        </nav>
      ) : null}
    </header>
  );
}
