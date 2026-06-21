import type { ReactNode } from "react";
import { TYPE } from "@/lib/type-scale";

/**
 * Placeholder panel for control-center sections that later WEB tickets fill in.
 * Keeps the scaffold's navigation honest — the slot exists, the depth lands next.
 */
export default function ComingSoon({
  title,
  ticket,
  blurb,
  children,
}: {
  title: string;
  ticket: string;
  blurb: string;
  children?: ReactNode;
}) {
  return (
    <div className="px-6 py-8 sm:px-10 sm:py-10">
      <div className="flex items-center gap-3">
        <h1 className={`${TYPE.pageTitle} text-ink`}>{title}</h1>
        <span className="rounded-full bg-canvas px-2.5 py-1 text-[12px] font-medium text-faint">
          {ticket}
        </span>
      </div>
      <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-muted">{blurb}</p>

      <div className="mt-8 flex min-h-[220px] flex-col items-center justify-center rounded-[21px] border border-dashed border-line bg-paper/60 px-6 text-center">
        <p className="text-[15px] font-medium text-ink">Coming soon</p>
        <p className="mt-1 text-[14px] text-faint">
          This section is part of the Business Control Center build ({ticket}).
        </p>
        {children}
      </div>
    </div>
  );
}
