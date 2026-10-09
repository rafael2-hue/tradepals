"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CornersIn } from "@/lib/icons";

/**
 * Demo controls (WEB-325). Only shown when the demo owns the whole window (a
 * standalone /demo visit): the sign-up chip + an exit button. Embedded in an iframe
 * (the landing hero) it renders NOTHING — the preview stays clean and unbranded.
 *
 * Desktop: bottom-centre. Phone/tablet: a compact pair in the bottom-right corner,
 * above the tab bar, so it doesn't cover the tab icons. A page with its own bar at
 * the foot of the screen (Capture's check) hides it there by setting
 * `data-demo-overlay="off"` on <html> (DEMO_OVERLAY_OFF).
 */
export const DEMO_OVERLAY_OFF = "demoOverlay";

export default function DemoOverlay() {
  const [topLevel, setTopLevel] = useState(false);
  const [off, setOff] = useState(false);

  useEffect(() => {
    setTopLevel(window.self === window.top);
    const root = document.documentElement;
    const read = () => setOff(root.dataset[DEMO_OVERLAY_OFF] === "off");
    read();
    const mo = new MutationObserver(read);
    mo.observe(root, { attributes: true, attributeFilter: ["data-demo-overlay"] });
    return () => mo.disconnect();
  }, []);

  if (!topLevel) return null;

  return (
    <div
      className={`fixed right-3 z-40 flex items-center gap-1.5 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] lg:bottom-2 lg:right-auto lg:left-1/2 lg:-translate-x-1/2 lg:gap-2 ${
        off ? "max-lg:hidden" : ""
      }`}
    >
      <a
        href="/signup"
        target="_top"
        className="whitespace-nowrap rounded-md bg-primary transition-colors hover:bg-primary-hover px-3 py-1.5 text-[12px] font-medium text-white shadow-lg lg:px-4 lg:text-[12.5px]"
      >
        <span className="hidden lg:inline">You&apos;re in the live demo. </span>
        <span className="font-semibold">Get started →</span>
      </a>
      <Link
        href="/"
        title="Exit the demo"
        aria-label="Exit the demo"
        className="flex items-center gap-1.5 whitespace-nowrap rounded-md bg-paper px-2 py-1.5 text-[12.5px] font-medium text-muted transition-colors hover:bg-canvas hover:text-ink lg:px-3.5"
      >
        <CornersIn className="h-[13px] w-[13px]" />
        <span className="hidden lg:inline">Exit full screen</span>
      </Link>
    </div>
  );
}
