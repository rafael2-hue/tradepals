import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

/**
 * The marketing card: a **white surface delineated by a very subtle border**
 * (CLAUDE.md #12 — a shadow alone doesn't read white-on-white), at the softer
 * marketing radius (§5). One component, three padding sizes; never hand-roll a
 * card on a page.
 */
export default function Card({
  pad = "normal",
  lift = false,
  className,
  ...props
}: ComponentProps<"div"> & {
  pad?: "none" | "tight" | "normal" | "roomy";
  /** Add the restrained lift shadow. Off by default — the border does the work. */
  lift?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-line bg-paper",
        pad === "tight" && "p-4",
        pad === "normal" && "p-6",
        pad === "roomy" && "p-8 sm:p-10",
        lift && "shadow-soft",
        className,
      )}
      {...props}
    />
  );
}

/**
 * Card title + body, so every card's internal type scale matches. Optional —
 * cards that hold a screenshot or a table compose their own contents.
 */
export function CardText({
  title,
  children,
  className,
}: {
  title: string;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <p className="text-[15px] font-semibold text-ink">{title}</p>
      {children ? (
        <p className="mt-1.5 text-[14px] leading-relaxed text-muted">{children}</p>
      ) : null}
    </div>
  );
}
