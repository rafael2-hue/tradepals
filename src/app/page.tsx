import Image from "next/image";
import { Container } from "@/components/ui/Container";
import Footer from "@/components/Footer";
import { APP_LOGIN_URL, APP_SIGNUP_URL } from "@/lib/links";

/**
 * WEB-319 — the front door. One page: logo, one line, the product, and the
 * two ways in (Sign up / Log in → app.tradepals.co). The full marketing site
 * (WEB-313+) will replace this when it lands; until then the apex stays this
 * simple on purpose.
 */
export default function Home() {
  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <header>
        <Container>
          <div className="flex h-16 items-center justify-between">
            <span className="flex items-center gap-2.5">
              <Image
                src="/app-icon.png"
                alt="TradePals"
                width={36}
                height={36}
                quality={100}
                priority
                className="h-9 w-9 rounded-[9px]"
              />
              <span className="text-[19px] font-semibold tracking-tight text-ink">
                TradePals
              </span>
            </span>
            <a
              href={APP_LOGIN_URL}
              className="rounded-lg border border-line bg-paper px-4 py-2 text-[14px] font-medium text-ink shadow-soft transition-colors hover:bg-ink/[0.04]"
            >
              Log in
            </a>
          </div>
        </Container>
      </header>

      <main className="flex flex-1 items-center py-12 sm:py-16">
        <Container>
          <div className="grid items-center gap-12 lg:grid-cols-[1.3fr_1fr] lg:gap-14">
            <div className="max-w-2xl">
              <h1 className="text-[clamp(2.5rem,5vw,4rem)] font-medium leading-[1.05] tracking-[-0.027em] text-ink">
                The workflow tool for electricians
              </h1>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <a
                  href={APP_SIGNUP_URL}
                  className="rounded-lg bg-ink px-5 py-2.5 text-[15px] font-medium text-paper transition-opacity hover:opacity-90"
                >
                  Sign up
                </a>
                <a
                  href={APP_LOGIN_URL}
                  className="rounded-lg border border-line bg-paper px-5 py-2.5 text-[15px] font-medium text-ink shadow-soft transition-colors hover:bg-ink/[0.04]"
                >
                  Log in
                </a>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-[340px] lg:max-w-[380px]">
              <Image
                src="/mockups/home-mockup.png"
                alt="The TradePals home screen — money in, quick actions and recent leads"
                width={743}
                height={1238}
                quality={100}
                priority
                className="h-auto w-full"
              />
            </div>
          </div>
        </Container>
      </main>

      <Footer />
    </div>
  );
}
