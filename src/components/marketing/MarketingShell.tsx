"use client";

import { createContext, useContext, useEffect, useState } from "react";

/**
 * Marketing theme scope (WEB-325). The site defaults to light (the approved
 * mocks) but the footer's day/night toggle flips this wrapper between
 * `.force-light` and `.force-dark`, remapping the semantic tokens for the
 * subtree only — the app's own html-level theme (WEB-144) is untouched.
 * Choice persists separately under `marketing-theme`.
 */
type ThemeValue = { dark: boolean; toggle: () => void };
const ThemeCtx = createContext<ThemeValue>({ dark: false, toggle: () => {} });

export const useMarketingTheme = () => useContext(ThemeCtx);

export default function MarketingShell({ children }: { children: React.ReactNode }) {
  // Dark by default — the marketing showcase aesthetic (night-mode app embeds).
  // Users can still flip to light via the footer toggle (persisted as "light").
  const [dark, setDark] = useState(true);

  useEffect(() => {
    setDark(localStorage.getItem("marketing-theme") !== "light");
  }, []);

  const toggle = () => {
    const next = !dark;
    localStorage.setItem("marketing-theme", next ? "dark" : "light");
    setDark(next);
  };

  return (
    <ThemeCtx.Provider value={{ dark, toggle }}>
      <div
        className={`${dark ? "force-dark" : "force-light"} flex min-h-screen flex-col bg-canvas text-ink`}
      >
        {children}
      </div>
    </ThemeCtx.Provider>
  );
}
