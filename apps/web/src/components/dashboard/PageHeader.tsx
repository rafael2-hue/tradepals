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
      {/* One row: the title (or breadcrumb) on the left, the buttons on the right —
          on phones too (founder, 10 Oct 2026: buttons sit beside the title, not under
          it). The title takes what's left and truncates; the buttons only drop to a
          line of their own if they alone are wider than the screen (WEB-471). */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {/* Sub-page tabs sit beside the title, and wrap under it only when there
            isn't room. */}
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2.5 gap-y-2">
          <Breadcrumb items={breadcrumb} mobileTitle={mobileTitle} />
          {titleAccessory}
          {tabs}
        </div>
        <div className="ml-auto flex shrink-0 flex-wrap items-center justify-end gap-2">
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
