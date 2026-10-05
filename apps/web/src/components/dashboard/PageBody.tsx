/**
 * Shared page content body (CLAUDE.md #15). Provides the one consistent top padding
 * below the header divider + the scroll region. The horizontal gutter comes from
 * <Page>'s padding (shared with the header), so content is left-aligned and
 * stretches to the same left/right inset as the breadcrumb — no per-page
 * mx-auto / max-w centering or ad-hoc padding. Every page renders through this.
 */
export default function PageBody({
  children,
  scroll = true,
  className = "",
}: {
  children: React.ReactNode;
  scroll?: boolean;
  className?: string;
}) {
  return (
    // Phones: the scroll area runs to the screen edge (-mx-5 px-5 against Page's
    // padding), so the scrollbar sits at the edge, clear of the content.
    <div className={`-mx-5 min-h-0 flex-1 px-5 pt-4 sm:mx-0 sm:px-0 ${scroll ? "overflow-y-auto" : "overflow-hidden"} ${className}`}>
      {children}
    </div>
  );
}
