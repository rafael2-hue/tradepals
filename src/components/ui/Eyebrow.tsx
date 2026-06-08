import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Eyebrow({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.14em] text-brand-600",
        className,
      )}
    >
      <span className="h-1 w-1 rounded-full bg-brand-500" />
      {children}
    </span>
  );
}
