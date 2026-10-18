import Link from "next/link";
import { PRODUCT_NAME } from "@/lib/brand";

export default function SiteHeader() {
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="text-[15px] font-semibold tracking-tight">
          {PRODUCT_NAME}
        </Link>
        <nav className="flex items-center gap-5 text-[13px] font-medium text-muted">
          <Link href="/demo" className="hover:text-ink">
            Live demo
          </Link>
          <Link href="/new" className="hover:text-ink">
            Load a catalogue
          </Link>
        </nav>
      </div>
    </header>
  );
}
