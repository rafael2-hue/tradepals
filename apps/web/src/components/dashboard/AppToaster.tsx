"use client";

import { Toaster } from "sonner";
import { CheckCircle, XCircle, Bell } from "@/lib/icons";

/**
 * The single app-wide toast surface (WEB-390 · CLAUDE.md #18). Mounted once in the
 * dashboard layout. Bottom-right, inset from the edges, stacks upward. Styling (near-
 * square radius #8, theme tokens #14, restrained shadow, the darker progress line +
 * hover-pause) lives in globals.css keyed off sonner's `data-sonner-*` attributes;
 * here we only set position + our per-type icons (neutral/onyx · red · neutral —
 * never blue). Callers use `@/lib/toast`, never sonner directly.
 */
export default function AppToaster() {
  return (
    <Toaster
      position="bottom-right"
      offset={16}
      gap={10}
      closeButton
      toastOptions={{ className: "tp-toast", duration: 5000 }}
      icons={{
        success: <CheckCircle className="h-[18px] w-[18px] text-ink" />,
        error: <XCircle className="h-[18px] w-[18px] text-red-600" />,
        info: <Bell className="h-[18px] w-[18px] text-muted" />,
      }}
    />
  );
}
