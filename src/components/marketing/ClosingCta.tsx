import Section from "./Section";
import { APP_LOGIN_URL, APP_SIGNUP_URL } from "@/lib/links";

/** WEB-315 closing CTA — repeat the promise, one onyx action. */
export default function ClosingCta() {
  return (
    <Section id="get-started">
      <div className="rounded-2xl border border-line bg-canvas px-8 py-14 text-center sm:px-12 sm:py-16">
        <h2 className="mx-auto max-w-2xl text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          The paperwork is done before you leave the driveway
        </h2>
        <p className="mx-auto mt-4 max-w-md text-[16px] leading-relaxed text-muted">
          Quote, invoice and certify by voice, on site. Free to download.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <a
            href={APP_SIGNUP_URL}
            className="rounded-lg bg-ink px-6 py-3 text-[15px] font-medium text-paper shadow-soft transition-opacity hover:opacity-90"
          >
            Get started
          </a>
          <a
            href={APP_LOGIN_URL}
            className="text-[15px] font-medium text-muted transition-colors hover:text-ink"
          >
            Log in
          </a>
        </div>
      </div>
    </Section>
  );
}
