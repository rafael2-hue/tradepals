import Image from "next/image";
import {
  APP_LOGIN_URL,
  APP_SIGNUP_URL,
  APP_STORE_URL,
} from "@/lib/links";

/** WEB-315 footer — Product · Company · Legal, on the shared gutter. */

const COLUMNS: { title: string; links: { label: string; href: string }[] }[] = [
  {
    title: "Product",
    links: [
      { label: "Features", href: "#features" },
      { label: "Get started", href: APP_SIGNUP_URL },
      { label: "Log in", href: APP_LOGIN_URL },
      { label: "iPhone app", href: APP_STORE_URL },
    ],
  },
  {
    title: "Company",
    links: [{ label: "Support", href: "/support" }],
  },
  {
    title: "Legal",
    links: [
      { label: "Privacy", href: "/privacy" },
      { label: "Terms", href: "/terms" },
    ],
  },
];

export default function MarketingFooter() {
  return (
    <footer className="border-t border-line bg-paper">
      <div className="mx-auto w-full max-w-6xl px-6 py-14 sm:px-10">
        <div className="grid gap-10 sm:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <a href="/" className="flex items-center gap-2.5">
              <Image
                src="/app-icon.png"
                alt=""
                width={28}
                height={28}
                quality={100}
                className="h-7 w-7 rounded-[7px]"
              />
              <span className="text-[16px] font-semibold tracking-tight text-ink">
                TradePals
              </span>
            </a>
            <p className="mt-3 max-w-xs text-[13px] leading-relaxed text-muted">
              The workflow tool for electricians. Quote, invoice and certify by
              voice, on site.
            </p>
          </div>

          {COLUMNS.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-faint">
                {col.title}
              </p>
              <ul className="mt-3 flex flex-col gap-2">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <a
                      href={l.href}
                      className="text-[14px] text-muted transition-colors hover:text-ink"
                    >
                      {l.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <p className="mt-12 text-[13px] text-faint">
          © {new Date().getFullYear()} TradePals. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
