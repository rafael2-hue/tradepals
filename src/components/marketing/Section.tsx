import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

/**
 * WEB-315 — the one shared section wrapper for the marketing site: one
 * max-width, one horizontal gutter, one vertical rhythm. No per-section
 * ad-hoc padding — pick a rhythm variant instead.
 *
 * `SECTION_SHELL` is exported so the chrome (nav bar, footer) lines its content
 * up on exactly the same gutter as every section. Never re-declare the
 * max-width or the padding anywhere else.
 */
export const SECTION_SHELL = "mx-auto w-full max-w-6xl px-6 sm:px-10";

export default function Section({
  rhythm = "normal",
  className,
  ...props
}: ComponentProps<"section"> & {
  /**
   * normal = standard band · tight = strips (standards bar) · loose = the one
   * or two sections that need air (hero, final CTA) · none = self-padded
   */
  rhythm?: "normal" | "tight" | "loose" | "none";
}) {
  return (
    <section
      className={cn(
        SECTION_SHELL,
        "scroll-mt-24",
        rhythm === "normal" && "py-16 sm:py-24",
        rhythm === "tight" && "py-10 sm:py-12",
        rhythm === "loose" && "py-20 sm:py-32",
        className,
      )}
      {...props}
    />
  );
}
