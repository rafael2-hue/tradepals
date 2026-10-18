import Link from "next/link";
import { BUTTON } from "@/components/ui";
import { PRODUCT_NAME } from "@/lib/brand";

export default function SiteHeader() {
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="text-[15px] font-semibold tracking-tight">
          {PRODUCT_NAME}
        </Link>
        <nav className="flex items-center gap-4">
          <Link href="/demo" className="text-[13px] font-medium text-muted hover:text-ink">
            See it work
          </Link>
          <Link href="/book" className={`${BUTTON.primary} h-8 px-3`}>
            Book a demo
          </Link>
        </nav>
      </div>
    </header>
  );
}
