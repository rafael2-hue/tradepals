import Link from "next/link";
import { Plus } from "@/lib/icons";
import { buttonClass } from "./Button";

/**
 * "+ Use a template" header button (WEB-260) — sits next to the create button on
 * Jobs/Projects and routes to the templates page. Same shared cert-style button as
 * the create button (WEB-437), but the secondary/utility variant (white + faint
 * border) so the Onyx create primary still stands out (design #13).
 */
export default function UseTemplateButton() {
  return (
    <Link href="/dashboard/templates" title="Use a template" aria-label="Use a template" className={buttonClass("utility", "max-md:hidden")}>
      <Plus className="h-3.5 w-3.5" strokeWidth={2} />
      {/* WEB-471 — label collapses to the icon on mobile so the header cluster never overflows. */}
      <span className="hidden sm:inline">Use a template</span>
    </Link>
  );
}
