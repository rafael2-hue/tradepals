import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * The onyx accent panel (docs/marketing-site-v2.md §5) — the site's one dark
 * surface, used for the problem stats, the money comparison and the beliefs
 * section. Built on the `panel` tokens so it inverts correctly in night mode
 * (onyx would disappear on a near-black page, so `.marketing-dark` lifts it).
 *
 * Blue stays money-only (CLAUDE.md #2) and never appears here.
 */
export function Panel({
  pad = "normal",
  className,
  ...props
}: ComponentProps<"div"> & { pad?: "none" | "normal" | "roomy" }) {
  return (
    <div
      className={cn(
        "rounded-2xl bg-panel text-panel-ink",
        pad === "normal" && "p-8 sm:p-10",
        pad === "roomy" && "p-10 sm:p-14",
        className,
      )}
      {...props}
    />
  );
}

/**
 * A figure with its label and, where the number comes from outside the product,
 * its source. `source` is deliberately part of the type: an external statistic
 * without a citation should not render.
 */
export type Stat = {
  /** The number itself, pre-formatted. e.g. "£4,440" · "3.9%" · "70". */
  figure: string;
  /** What the number is. A short phrase, sentence case. */
  label: string;
  /** Required for any figure that isn't ours: visible link + retrieval date. */
  source?: { label: string; href: string };
};

type Props = {
  /** Optional heading inside the panel. A full sentence ending in a period. */
  headline?: string;
  /** The one big figure. */
  lead: Stat;
  /** Supporting figures, shown smaller beside or under the lead. */
  stats?: Stat[];
  /** Footnote line — e.g. "Prices as published, 30 July 2026." */
  note?: ReactNode;
  className?: string;
};

export default function StatPanel({ headline, lead, stats = [], note, className }: Props) {
  // Same guard SectionHead carries. `headline` renders an <h2>, so it is bound by the
  // same tone rule, and without a warning here the rule only held on one of the two
  // components that emit an H2 — which is how "What it costs" shipped as a heading.
  if (
    process.env.NODE_ENV !== "production" &&
    headline &&
    !/[.?]$/.test(headline.trim())
  ) {
    console.warn(
      `[StatPanel] Headline should be a full sentence ending in a period: "${headline}"`,
    );
  }

  return (
    <Panel pad="roomy" className={className}>
      {headline ? (
        <h2 className="max-w-2xl text-[clamp(1.5rem,2.6vw,2rem)] font-semibold leading-[1.15] tracking-[-0.02em] text-panel-ink">
          {headline}
        </h2>
      ) : null}

      <div
        className={cn(
          "flex flex-col gap-8 sm:flex-row sm:items-end sm:justify-between",
          headline && "mt-10",
        )}
      >
        <div>
          <p className="text-[clamp(3rem,7vw,4.75rem)] font-semibold leading-none tracking-[-0.04em] text-panel-ink">
            {lead.figure}
          </p>
          <p className="mt-3 max-w-xs text-[15px] leading-relaxed text-panel-muted">{lead.label}</p>
          <StatSource source={lead.source} />
        </div>

        {stats.length > 0 ? (
          <div className="grid gap-6 sm:grid-cols-2 sm:gap-8">
            {stats.map((s) => (
              <div key={s.figure + s.label} className="sm:max-w-[16rem]">
                <p className="text-[28px] font-semibold leading-none tracking-[-0.03em] text-panel-ink">
                  {s.figure}
                </p>
                <p className="mt-2 text-[14px] leading-relaxed text-panel-muted">{s.label}</p>
                <StatSource source={s.source} />
              </div>
            ))}
          </div>
        ) : null}
      </div>

      {note ? (
        <p className="mt-10 border-t border-panel-line pt-5 text-[13px] text-panel-muted">{note}</p>
      ) : null}
    </Panel>
  );
}

function StatSource({ source }: { source?: Stat["source"] }) {
  if (!source) return null;
  return (
    <a
      href={source.href}
      target="_blank"
      rel="noreferrer noopener"
      className="mt-2 inline-block text-[12.5px] text-panel-muted underline decoration-panel-line underline-offset-4 hover:text-panel-ink"
    >
      {source.label}
    </a>
  );
}
