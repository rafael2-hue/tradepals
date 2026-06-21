import Link from "next/link";
import { Plus } from "lucide-react";
import Breadcrumb, { type Crumb } from "./Breadcrumb";
import { TYPE } from "@/lib/type-scale";

/**
 * The consistent in-canvas page header (WEB-110 + CLAUDE.md #9):
 *   breadcrumb → [ title + sub-page tabs | action cluster ] → divider → content.
 * Action buttons are our round white style; `create` and the rest are per-page
 * (context-aware). `actions` lets a page slot in filter / view / open-details.
 */
export default function PageHeader({
  breadcrumb,
  title,
  titleAccessory,
  tabs,
  actions,
  create,
}: {
  breadcrumb: Crumb[];
  title: string;
  titleAccessory?: React.ReactNode;
  tabs?: React.ReactNode;
  actions?: React.ReactNode;
  create?: { href: string; label: string };
}) {
  return (
    <header className="shrink-0">
      <Breadcrumb items={breadcrumb} />
      <div className="mt-2 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <h1 className={`${TYPE.pageTitle} truncate text-ink`}>{title}</h1>
          {titleAccessory}
          {tabs}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {actions}
          {create ? (
            <Link
              href={create.href}
              title={create.label}
              aria-label={create.label}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-paper text-muted shadow-soft transition-colors hover:text-ink"
            >
              <Plus className="h-4 w-4" strokeWidth={2} />
            </Link>
          ) : null}
        </div>
      </div>
      <div className="mt-3 border-b border-line" />
    </header>
  );
}
