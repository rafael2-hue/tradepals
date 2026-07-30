"use client";

import { createContext, useContext, useEffect, useState } from "react";

/**
 * Marketing theme scope (WEB-325, rescoped per docs/marketing-site-v2.md §5).
 *
 * The site defaults to LIGHT — the approved visual system: the app's own
 * neutral off-white ground (`--color-canvas` #f6f7f9) with white cards on it and
 * onyx accent panels. The footer's day/night toggle flips this wrapper to
 * `.marketing-dark`. Choice persists under `marketing-theme`.
 *
 * The classes are `.marketing-light` / `.marketing-dark` + `.marketing-surface`,
 * NOT `.force-light` / `.force-dark`. `.force-light` is the print-artifact island
 * (InvoiceBuilder, certificates, PDFs) and has to stay pure white — the marketing
 * surface must never reach into it. `.marketing-surface` carries the softer
 * marketing radii; the app's own html-level theme (WEB-144) is untouched, and
 * nothing under /dashboard consumes these class names.
 */
type ThemeValue = { dark: boolean; toggle: () => void };
const ThemeCtx = createContext<ThemeValue>({ dark: false, toggle: () => {} });

export const useMarketingTheme = () => useContext(ThemeCtx);

export default function MarketingShell({ children }: { children: React.ReactNode }) {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setDark(localStorage.getItem("marketing-theme") === "dark");
  }, []);

  const toggle = () => {
    const next = !dark;
    localStorage.setItem("marketing-theme", next ? "dark" : "light");
    setDark(next);
  };

  return (
    <ThemeCtx.Provider value={{ dark, toggle }}>
      <div
        className={`${dark ? "marketing-dark" : "marketing-light"} marketing-surface flex min-h-screen flex-col`}
      >
        {children}
      </div>
    </ThemeCtx.Provider>
  );
}
