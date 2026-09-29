import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * The one section heading for the marketing site (docs/marketing-site-v2.md §4).
 *
 * Structure is fixed: a small normal-case eyebrow, then the H2, then an optional
 * lede. Compose it; never hand-set a heading size on a page.
 *
 * Tone rule enforced here: **every H2 is a full sentence ending in a period.**
 * A dev-only warning fires if a title arrives without terminal punctuation, so
 * the rule can't quietly rot across pages. (Question marks are allowed for the
 * FAQ; exclamation marks are not — no hype.)
 */
type Props = {
  /** Small label above the heading. Normal case, never uppercase (CLAUDE.md #5). */
  eyebrow?: string;
  /** The H2. A full sentence, ending in a period. */
  title: string;
  /** One or two short sentences under the heading. */
  lede?: ReactNode;
  align?: "left" | "center";
  /** `panel` = sitting on an onyx accent panel, so the text inverts. */
  tone?: "ink" | "panel";
  /** Render the heading at h1 level (the one page-title case per page). */
  as?: "h1" | "h2";
  className?: string;
};

export default function SectionHead({
  eyebrow,
  title,
  lede,
  align = "left",
  tone = "ink",
  as: Heading = "h2",
  className,
}: Props) {
  if (process.env.NODE_ENV !== "production" && !/[.?]$/.test(title.trim())) {
    console.warn(
      `[SectionHead] Heading should be a full sentence ending in a period: "${title}"`,
    );
  }

  const onPanel = tone === "panel";

  return (
    <div
      className={cn(
        "max-w-3xl",
        align === "center" && "mx-auto text-center",
        className,
      )}
    >
      {eyebrow ? (
        <p
          className={cn(
            "text-[13px] font-medium",
            onPanel ? "text-panel-muted" : "text-muted",
          )}
        >
          {eyebrow}
        </p>
      ) : null}
      <Heading
        className={cn(
          "text-[clamp(1.75rem,3.4vw,2.5rem)] font-semibold leading-[1.12] tracking-[-0.025em]",
          eyebrow && "mt-2.5",
          onPanel ? "text-panel-ink" : "text-ink",
        )}
      >
        {title}
      </Heading>
      {lede ? (
        <p
          className={cn(
            "mt-4 text-[17px] leading-relaxed",
            onPanel ? "text-panel-muted" : "text-muted",
          )}
        >
          {lede}
        </p>
      ) : null}
    </div>
  );
}
