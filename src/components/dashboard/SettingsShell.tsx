import type { ReactNode } from "react";

/**
 * Settings page layout (WEB-174) — an intentional exception to Design.md
 * "No page titles". The section title is CENTRED down the middle of the canvas,
 * with the editable content below in a centred, comfortable max-width column of
 * grouped setting-row cards. Distinct from the rest of the app on purpose.
 * Neutral / restrained; blue stays money-only.
 */
export function SettingsShell({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <div className="h-full overflow-y-auto px-4 py-8 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-[640px]">
        <header className="mb-7 text-center">
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-ink">{title}</h1>
          {description ? <p className="mx-auto mt-1.5 max-w-md text-[13px] text-faint">{description}</p> : null}
        </header>
        <div className="space-y-5">{children}</div>
      </div>
    </div>
  );
}

/** A grouped card on the settings page. */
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
    <section className="rounded-[18px] border border-line bg-paper p-5 sm:p-6">
      {title ? <h2 className="text-[14px] font-semibold text-ink">{title}</h2> : null}
      {description ? <p className="mt-0.5 text-[13px] text-faint">{description}</p> : null}
      <div className={title || description ? "mt-4" : ""}>{children}</div>
    </section>
  );
}

/** One setting: label + helper text on the left, control on the right. */
export function SettingRow({
  label,
  description,
  children,
  divided = true,
}: {
  label: string;
  description?: string;
  children: ReactNode;
  divided?: boolean;
}) {
  return (
    <div
      className={`flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0 ${
        divided ? "border-b border-line last:border-0" : ""
      }`}
    >
      <div className="min-w-0">
        <p className="text-[13px] font-medium text-ink">{label}</p>
        {description ? <p className="mt-0.5 text-[13px] text-faint">{description}</p> : null}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}
