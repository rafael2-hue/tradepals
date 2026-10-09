import Link from "next/link";
import { Plus } from "@/lib/icons";
import Breadcrumb, { type Crumb } from "./Breadcrumb";
import Tip from "./Tip";

/**
 * The consistent in-canvas page header (WEB-110 + CLAUDE.md #9):
 *   [ breadcrumb (the page identifier) + sub-page tabs | action cluster ]
 *   → full-width divider (edge to edge) → content.
 * No large page-title H1 — the breadcrumb is the header. The title is kept only as
 * an sr-only heading for accessibility. Action buttons are our round white style.
 */
export default function PageHeader({
  breadcrumb,
  title,
  titleAccessory,
  tabs,
  actions,
  create,
  mobileTitle = true,
}: {
  breadcrumb: Crumb[];
  title: string;
  titleAccessory?: React.ReactNode;
  tabs?: React.ReactNode;
  actions?: React.ReactNode;
  create?: { href: string; label: string };
  /** false: on phones show only "‹ Parent" (the page heads itself with its own title). */
  mobileTitle?: boolean;
}) {
  return (
    <header className="shrink-0">
      {/* WEB-471 — the row wraps on small screens so the action cluster drops to its
          own line (right-aligned via ml-auto) instead of running off the right edge;
          the cluster itself wraps too. On wide screens everything sits on one line,
          so desktop is unchanged. */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {/* Nav moved to a bottom tab bar on mobile, so the breadcrumb starts at the
            left edge again (no top-left hamburger to clear). */}
        {/* Sub-page tabs wrap under the breadcrumb when there isn't room beside it
            (phones), instead of squeezing the page name down to "I…". */}
        <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-2">
          <Breadcrumb items={breadcrumb} mobileTitle={mobileTitle} />
          {titleAccessory}
          {tabs}
        </div>
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
          {actions}
          {create ? (
            <Link
              href={create.href}
              aria-label={create.label}
              className="group/tip relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-ink/5 hover:text-ink active:bg-ink/10"
            >
              <Plus className="h-4 w-4" strokeWidth={2} />
              <Tip label={create.label} align="end" />
            </Link>
          ) : null}
        </div>
      </div>
      <h1 className="sr-only">{title}</h1>
      {/* Full-width divider — breaks out of the canvas padding, edge to edge. */}
      <div className="-mx-4 mt-3 hidden border-b border-line sm:-mx-6 lg:block" />
    </header>
  );
}
