"use client";

import { Sun, Moon } from "@/lib/icons";
import { useMarketingTheme } from "@/components/marketing/MarketingShell";

/** Footer day/night switch for the marketing site (WEB-325) — sits by About us. */
export default function SiteThemeToggle() {
  const { dark, toggle } = useMarketingTheme();
  const Icon = dark ? Sun : Moon;

  return (
    <button
      type="button"
      onClick={toggle}
      title={dark ? "Switch to day" : "Switch to night"}
      aria-label={dark ? "Switch to day mode" : "Switch to night mode"}
      className="flex h-[29px] w-[29px] items-center justify-center rounded-full border border-line bg-paper text-muted shadow-button hover:text-ink"
    >
      <Icon className="h-[14px] w-[14px]" />
    </button>
  );
}
