import Link from "next/link";
import { Plus } from "@/lib/icons";

/**
 * "+ Use a template" header button (WEB-260) — sits next to the create button on
 * Jobs/Projects and routes to the templates page. Same rounded-square shape as the
 * create button, but the secondary/utility style (white + faint border) so the
 * Onyx create primary still stands out (design #13).
 */
export default function UseTemplateButton() {
  return (
    <Link
      href="/dashboard/templates"
      title="Use a template"
      className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-line bg-paper px-3 text-[13px] font-medium text-ink shadow-button transition-colors hover:bg-canvas"
    >
      <Plus className="h-4 w-4" strokeWidth={2} />
      Use a template
    </Link>
  );
}
