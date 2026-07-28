"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CornersIn } from "@/lib/icons";

/**
 * Bottom-centre demo controls (WEB-325). Only shown when the demo owns the whole
 * window (a standalone /demo visit): the sign-up chip + an "Exit full screen" pill.
 * Embedded in an iframe (the landing hero) it renders NOTHING — the preview stays
 * clean and unbranded, with the page's own CTAs doing the selling.
 */
export default function DemoOverlay() {
  const [topLevel, setTopLevel] = useState(false);

  useEffect(() => {
    setTopLevel(window.self === window.top);
  }, []);

  if (!topLevel) return null;

  return (
    <div className="fixed bottom-2 left-2 right-2 z-40 flex flex-wrap items-center justify-center gap-2 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:flex-nowrap">
      <a
        href="/signup"
        target="_top"
        className="whitespace-nowrap rounded-md bg-ink px-4 py-1.5 text-[12.5px] font-medium text-paper shadow-lg"
      >
        You&apos;re in the live demo. <span className="font-semibold">Get started free →</span>
      </a>
      <Link
        href="/"
        title="Exit full screen"
        className="flex items-center gap-1.5 whitespace-nowrap rounded-md border border-line bg-paper px-3.5 py-1.5 text-[12.5px] font-medium text-muted shadow-button hover:text-ink"
      >
        <CornersIn className="h-[13px] w-[13px]" />
        Exit full screen
      </Link>
    </div>
  );
}
