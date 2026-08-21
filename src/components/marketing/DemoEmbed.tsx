import Link from "next/link";
import ShotFrame from "@/components/marketing/ShotFrame";

/**
 * The homepage IS the product: the real `/demo` control centre, same-origin, in
 * an iframe you can actually use — click a job, open the schedule, look at the
 * tools. No sign-up, no fixtures behind a screenshot.
 *
 * ── Why this shape ──────────────────────────────────────────────────────────
 * • **Interactive, not a preview.** An earlier version of this embed was
 *   `pointer-events-none` behind a transparent shield, with marketing tabs on
 *   top driving the iframe's src. Both are gone: the visitor drives the app's
 *   OWN sidebar, which is the thing being sold, and marketing tabs would have
 *   gone stale the moment they navigated inside the frame.
 * • **Desktop embeds, mobile links.** Below `lg` this is a screenshot that opens
 *   `/demo`, NOT a shrunken iframe, for three reasons that all showed up in
 *   testing: the app clips rather than reflows in a ~342px frame (the Status
 *   column is cut in half); a full app filling the viewport traps the page
 *   scroll, so swiping to read on scrolls the app instead; and the demo's own
 *   mobile layout, with its bottom tab bar, is simply better full screen. The
 *   iframe is `hidden` below `lg` AND `loading="lazy"`, so a phone does not
 *   download the whole app to render an element it never sees.
 * • **Nothing to clean up inside.** `/demo` already knows it is embedded:
 *   `DemoOverlay` renders nothing when `window.self !== window.top`, so the
 *   "You're in the live demo" chip and the exit pill only appear full screen.
 *   `DemoTheme` listens for the `marketing-theme` storage event, so the footer's
 *   day/night toggle flips the app inside the frame with the page around it.
 * • **The proxy keeps it inside.** Unauthenticated `/dashboard/*` navigations
 *   are remapped back into `/demo/*` (tp_demo cookie), so the app's real links
 *   work untouched and a click cannot escape into a signed-out dashboard.
 *
 * ⚠️ The demo mirrors four list pages — jobs, schedule, customers, tools.
 * Anything deeper (a job record, inbox, certificates, documents) lands on the
 * `/demo/[...rest]` sign-up card. That is the ceiling on how far a visitor gets
 * before hitting a wall, and it is the thing to widen if this page is meant to
 * carry the pitch on its own.
 *
 * Server component on purpose — there is no state to hold.
 */
export default function DemoEmbed() {
  return (
    <>
      {/* Desktop — the running app, fully usable. */}
      <div className="hidden rounded-lg bg-well p-2 sm:p-3 lg:block">
        <div className="h-[720px] overflow-hidden rounded-lg bg-paper">
          <iframe
            src="/demo/jobs"
            title="The TradePals control centre, running on sample data"
            loading="lazy"
            className="h-full w-full border-0"
          />
        </div>
      </div>

      {/* Below lg — one tap into the full-screen demo, where the app's own
          mobile layout takes over. */}
      <Link href="/demo" className="relative block lg:hidden" aria-label="Open the live demo">
        <ShotFrame
          src="/hero/job-detail.png"
          label="A TradePals job record: status, customer, notes, photos, quote and invoice in one place"
          ratio="42 / 25"
          priority
        />
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="rounded-lg bg-ink px-5 py-3 text-[15px] font-semibold text-paper shadow-soft">
            Open the live demo
          </span>
        </span>
      </Link>
    </>
  );
}
