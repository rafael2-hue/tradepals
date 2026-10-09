import type { ReactNode } from "react";
import Page from "./Page";
import { HeaderSlotProvider, HeaderSlotTarget } from "./HeaderSlot";

/**
 * Settings tab layout (WEB-462) — brought onto the standard app shell. Every tab
 * renders through the shared <Page>: the in-canvas breadcrumb header
 * (`Settings › <tab>`, no large H1 — design #9) with the top-right action cluster,
 * then the content on the shared content gutter (left-aligned, no mx-auto /
 * centering — design #15). A tab's primary form action(s) portal into the header
 * cluster via <HeaderSlot> (rule #16), instead of stacking at the bottom of a card.
 * Replaces the old centred marketing-style header + bottom-of-card actions.
 */
export function SettingsShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <HeaderSlotProvider>
      <Page
        breadcrumb={[{ label: "Settings", href: "/dashboard/settings" }, { label: title }]}
        title={title}
        actions={<HeaderSlotTarget />}
      >
        <div className="max-w-[720px] space-y-10 pb-6">{children}</div>
      </Page>
    </HeaderSlotProvider>
  );
}

/** A group on a settings tab — a heading and its rows, straight on the canvas; spacing
 *  separates one group from the next (simplicity first, founder, 9 Oct 2026). */
export function SettingsSection({
  title,
  description,
  children,
}: {
  title?: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section>
      {title ? <h2 className="text-[14px] font-semibold text-ink">{title}</h2> : null}
      {description ? <p className="mt-0.5 text-[13px] text-faint">{description}</p> : null}
      <div className={title || description ? "mt-4" : ""}>{children}</div>
    </section>
  );
}

/** One setting: label + helper text on the left, control on the right. Rows are
 *  separated by spacing only — no hairline divider lines (design #5/#7). */
export function SettingRow({
  label,
  description,
  children,
}: {
  label: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
      <div className="min-w-0">
        <p className="text-[13px] font-medium text-ink">{label}</p>
        {description ? <p className="mt-0.5 text-[13px] text-faint">{description}</p> : null}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}
