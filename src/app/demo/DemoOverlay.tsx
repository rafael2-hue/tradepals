"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CornersIn } from "@/lib/icons";

/**
 * Bottom-centre demo controls (WEB-325): the sign-up chip always; an
 * "Exit full screen" pill only when the demo owns the whole window — inside
 * the one-pager's iframe it would just nest the site into the frame.
 */
export default function DemoOverlay() {
  const [topLevel, setTopLevel] = useState(false);

  useEffect(() => {
    setTopLevel(window.self === window.top);
  }, []);

  return (
    <div className="fixed bottom-2 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2">
      <a
        href="/signup"
        target="_top"
        className="whitespace-nowrap rounded-full bg-ink px-4 py-1.5 text-[12.5px] font-medium text-paper shadow-lg"
      >
        You&apos;re in the live demo. <span className="font-semibold">Get started free →</span>
      </a>
      {topLevel ? (
        <Link
          href="/"
          title="Exit full screen"
          className="flex items-center gap-1.5 whitespace-nowrap rounded-full border border-line bg-paper px-3.5 py-1.5 text-[12.5px] font-medium text-muted shadow-button hover:text-ink"
        >
          <CornersIn className="h-[13px] w-[13px]" />
          Exit full screen
        </Link>
      ) : null}
    </div>
  );
}
