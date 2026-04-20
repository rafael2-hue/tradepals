"use client";

import { useState } from "react";

const navLinks = [
  { label: "Features", href: "#features" },
  { label: "How It Works", href: "#how-it-works" },
  { label: "Pricing", href: "#pricing" },
  { label: "FAQ", href: "#faq" },
];

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <>
      {/* Top announcement bar */}
      <div className="bg-brand-500 text-white text-center py-2.5 px-4 text-sm">
        <span className="font-medium">
          Now with the Everyone Earns network &mdash; pass a lead, earn 10%.{" "}
        </span>
        <a
          href="#waitlist"
          className="underline underline-offset-2 font-semibold hover:text-brand-100 transition-colors"
        >
          Join the waitlist &rarr;
        </a>
      </div>

      {/* Main nav */}
      <nav className="sticky top-0 z-50 bg-charcoal-900/95 backdrop-blur-md border-b border-white/10">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-6">
          <div className="flex items-center justify-between h-16">
            {/* Logo — Nodes mark */}
            <a href="#" className="flex items-center gap-2.5">
              <svg
                className="w-8 h-8"
                viewBox="0 0 120 120"
                xmlns="http://www.w3.org/2000/svg"
              >
                <rect width="120" height="120" rx="26" fill="#0D0D0D" />
                <circle cx="50" cy="50" r="24" fill="#FFFFFF" />
                <circle cx="70" cy="70" r="24" fill="#FFFFFF" />
                <path d="M 73.71 46.29 A 24 24 0 0 1 46.29 73.71 A 24 24 0 0 1 73.71 46.29 Z" fill="#007AFF" />
              </svg>
              <span className="text-lg font-bold text-white tracking-tight">
                TradePals
              </span>
            </a>

            {/* Desktop Links */}
            <div className="hidden md:flex items-center gap-8">
              {navLinks.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  className="text-[14px] font-medium text-white/80 hover:text-white transition-colors"
                >
                  {link.label}
                </a>
              ))}
            </div>

            {/* CTA Buttons */}
            <div className="hidden md:flex items-center gap-3">
              <a
                href="#features"
                className="px-4 py-2 text-[14px] font-medium text-white/80 hover:text-white transition-colors"
              >
                Learn more
              </a>
              <a
                href="#waitlist"
                className="px-5 py-2.5 bg-brand-500 text-white text-[14px] font-semibold rounded-lg hover:bg-brand-600 transition-all shadow-sm hover:shadow-md"
              >
                Join the waitlist
              </a>
            </div>

            {/* Mobile Hamburger */}
            <button
              className="md:hidden p-2"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Toggle menu"
            >
              <svg
                className="w-6 h-6 text-white"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={2}
                stroke="currentColor"
              >
                {mobileOpen ? (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M6 18L18 6M6 6l12 12"
                  />
                ) : (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5"
                  />
                )}
              </svg>
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileOpen && (
          <div className="md:hidden border-t border-white/10 bg-charcoal-900">
            <div className="px-5 py-5 space-y-4">
              {navLinks.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className="block text-[15px] font-medium text-white/80 hover:text-white"
                >
                  {link.label}
                </a>
              ))}
              <a
                href="#waitlist"
                onClick={() => setMobileOpen(false)}
                className="block w-full text-center px-5 py-3 bg-brand-500 text-white text-[15px] font-semibold rounded-lg hover:bg-brand-600 transition-colors"
              >
                Join the waitlist
              </a>
            </div>
          </div>
        )}
      </nav>
    </>
  );
}
