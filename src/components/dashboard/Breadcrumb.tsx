import Link from "next/link";
import { ChevronRight } from "lucide-react";

/** Breadcrumb path at the top of the canvas header (WEB-109). Last item = current. */
export type Crumb = { label: string; href?: string };

export default function Breadcrumb({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[12px] text-faint">
      {items.map((c, i) => {
        const last = i === items.length - 1;
        return (
          <span key={`${c.label}-${i}`} className="flex items-center gap-1.5">
            {i > 0 ? <ChevronRight className="h-3 w-3 shrink-0" /> : null}
            {c.href && !last ? (
              <Link href={c.href} className="hover:text-ink">
                {c.label}
              </Link>
            ) : (
              <span className={last ? "text-muted" : undefined}>{c.label}</span>
            )}
          </span>
        );
      })}
    </nav>
  );
}
