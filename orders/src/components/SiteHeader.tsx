import Link from "next/link";
import { PRODUCT_NAME } from "@/lib/brand";

export default function SiteHeader() {
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="text-[15px] font-semibold tracking-tight">
          {PRODUCT_NAME}
        </Link>
        <Link href="/new" className="text-[13px] font-medium text-muted hover:text-ink">
          Import a catalogue
        </Link>
      </div>
    </header>
  );
}
