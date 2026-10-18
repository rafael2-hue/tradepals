import Link from "next/link";
import { PRODUCT_NAME } from "@/lib/brand";

export default function SiteFooter() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-8 text-[13px] text-faint sm:px-6">
        <span>{PRODUCT_NAME}: paid invoices become branch orders.</span>
        <nav className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <Link href="/demo" className="hover:text-ink">
            See it work
          </Link>
          <Link href="/new" className="hover:text-ink">
            Try it with your price file
          </Link>
          <Link href="/book" className="hover:text-ink">
            Book a demo
          </Link>
        </nav>
      </div>
    </footer>
  );
}
