import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

/**
 * WEB-315 — the one shared section wrapper for the marketing site: one
 * max-width, one horizontal gutter, one vertical rhythm. No per-section
 * ad-hoc padding — pick a rhythm variant instead.
 */
export default function Section({
  rhythm = "normal",
  className,
  ...props
}: ComponentProps<"section"> & {
  /** normal = standard band · tight = strips (trust bar) · none = self-padded */
  rhythm?: "normal" | "tight" | "none";
}) {
  return (
    <section
      className={cn(
        "mx-auto w-full max-w-6xl scroll-mt-24 px-6 sm:px-10",
        rhythm === "normal" && "py-16 sm:py-24",
        rhythm === "tight" && "py-10 sm:py-12",
        className,
      )}
      {...props}
    />
  );
}
