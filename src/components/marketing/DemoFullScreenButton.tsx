"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CornersOut } from "@/lib/icons";

/**
 * Homepage-only topbar control (WEB-325): opens the embedded live demo full
 * screen. Utility round icon button in the app's own icon language, sitting
 * just left of Log in.
 */
export default function DemoFullScreenButton() {
  const pathname = usePathname();
  if (pathname !== "/") return null;

  return (
    <Link
      href="/demo"
      title="Open the live demo full screen"
      aria-label="Open the live demo full screen"
      className="mr-1.5 hidden h-[30px] w-[30px] items-center justify-center rounded-full border border-line bg-paper text-muted shadow-button hover:text-ink lg:flex"
    >
      <CornersOut className="h-[15px] w-[15px]" />
    </Link>
  );
}
