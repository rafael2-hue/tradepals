import PageHeader from "./PageHeader";
import type { Crumb } from "./Breadcrumb";

/**
 * The standard page layout inside the canvas (CLAUDE.md #9). Owns the canvas-inner
 * padding, the shared PageHeader, and the scrolling content region — so no page
 * hand-rolls its own header or scroll wrapper. Record views with a custom body
 * (two columns) use PageHeader directly instead.
 */
export default function Page({
  breadcrumb,
  title,
  titleAccessory,
  tabs,
  actions,
  create,
  children,
  scroll = true,
  contentClassName = "",
}: {
  breadcrumb: Crumb[];
  title: string;
  titleAccessory?: React.ReactNode;
  tabs?: React.ReactNode;
  actions?: React.ReactNode;
  create?: { href: string; label: string };
  children: React.ReactNode;
  scroll?: boolean;
  contentClassName?: string;
}) {
  return (
    <div className="flex h-full flex-col overflow-hidden p-4 sm:p-6">
      <PageHeader
        breadcrumb={breadcrumb}
        title={title}
        titleAccessory={titleAccessory}
        tabs={tabs}
        actions={actions}
        create={create}
      />
      <div className={`min-h-0 flex-1 ${scroll ? "overflow-y-auto" : "overflow-hidden"} pt-4 ${contentClassName}`}>
        {children}
      </div>
    </div>
  );
}
