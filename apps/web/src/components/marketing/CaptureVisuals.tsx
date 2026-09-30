import Image from "next/image";
import { CheckCircle, Circle, ShieldCheck } from "@/lib/icons";
import { cn } from "@/lib/cn";

/**
 * The homepage's Capture pictures. Real product screenshots carry the detail (see
 * /public/capture/shots, taken from /demo/capture); these compositions carry the
 * idea at a size a screenshot can't — the way Gmail's page draws its UI.
 *
 * Marketing-gate safe: white / greys / onyx only (rule #2). No amber, no green —
 * a flagged value is marked with an onyx outline here, and ticks are onyx.
 */

const SAMPLE_PHOTOS = [
  { src: "/capture/sample-board.svg", alt: "Photo of a consumer unit with the cover off" },
  { src: "/capture/sample-chart.svg", alt: "Photo of the circuit chart on the board door" },
  { src: "/capture/sample-sheet.svg", alt: "Photo of a handwritten test sheet" },
];

const SECTIONS: { title: string; note: string; done: boolean }[] = [
  { title: "Installation", note: "Flat 2, 2 Crescent Ct", done: true },
  { title: "Supply and earthing", note: "TN-C-S · Ze 0.24 Ω", done: true },
  { title: "Board and circuits", note: "9 circuits · 1 to check", done: false },
  { title: "Observations", note: "2 × C3", done: false },
];

/** Photos going in, a certificate being checked coming out. */
export function HeroVisual({ className }: { className?: string }) {
  return (
    <div className={cn("relative mx-auto w-full max-w-[540px] pb-16 sm:pb-20", className)}>
      <div className="relative ml-auto w-[92%] rounded-2xl border border-line bg-paper p-5 shadow-lift sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[12px] text-faint">EICR · read from 3 photos</p>
            <p className="mt-0.5 text-[16px] font-semibold text-ink">Check each section</p>
          </div>
          <span className="shrink-0 rounded-md bg-ink px-2.5 py-1 text-[12px] font-medium text-paper">2 of 4 checked</span>
        </div>

        <ul className="mt-4 space-y-1">
          {SECTIONS.map((s) => (
            <li key={s.title} className="flex items-center gap-3 rounded-lg px-2 py-2">
              {s.done ? (
                <CheckCircle className="h-[18px] w-[18px] shrink-0 text-ink" weight="fill" />
              ) : (
                <Circle className="h-[18px] w-[18px] shrink-0 text-faint" />
              )}
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-medium text-ink">{s.title}</span>
                <span className="block truncate text-[12.5px] text-muted">{s.note}</span>
              </span>
              <span className="shrink-0 text-[12px] font-medium text-faint">{s.done ? "Checked" : "To check"}</span>
            </li>
          ))}
        </ul>

        <FlagRow className="mt-3" />
      </div>

      {/* The photos, fanned under the corner of the card. */}
      <div className="absolute bottom-0 left-0 flex">
        {SAMPLE_PHOTOS.map((p, i) => (
          <div
            key={p.src}
            className={cn(
              "relative h-[74px] w-[98px] overflow-hidden rounded-lg border-4 border-paper bg-well shadow-soft sm:h-[96px] sm:w-[128px]",
              i > 0 && "-ml-6 sm:-ml-8",
              i === 0 && "-rotate-6",
              i === 1 && "rotate-2",
              i === 2 && "rotate-[8deg]",
            )}
          >
            <Image src={p.src} alt={p.alt} fill unoptimized className="object-cover" sizes="128px" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** One flagged value, the way the review shows it. */
function FlagRow({ className }: { className?: string }) {
  return (
    <div className={cn("rounded-lg border border-ink p-3", className)}>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[12px] text-faint">Circuit 5 · Smoke alarms · Zs</p>
          <p className="mt-0.5 text-[15px] font-semibold text-ink">1.36 Ω</p>
        </div>
        <span className="shrink-0 rounded-md border border-line bg-paper px-2.5 py-1 text-[12px] font-medium text-ink shadow-button">
          It&apos;s right
        </span>
      </div>
      <p className="mt-1.5 text-[12.5px] text-muted">Last digit smudged on the test sheet: 1.36 or 1.38.</p>
    </div>
  );
}

/** "Anything unclear is flagged" — the flag, larger, next to the photo it came from. */
export function FlagVisual() {
  return (
    <div className="rounded-2xl bg-well p-5 sm:p-8">
      <div className="grid items-center gap-5 sm:grid-cols-[1fr_1.1fr]">
        <div className="relative aspect-[4/3] overflow-hidden rounded-xl border-4 border-paper shadow-soft">
          <Image src="/capture/sample-sheet.svg" alt="The handwritten test sheet" fill unoptimized className="object-cover" sizes="360px" />
        </div>
        <div className="space-y-3">
          <FlagRow className="bg-paper" />
          <div className="rounded-lg border border-line bg-paper p-3">
            <p className="text-[12px] text-faint">Circuit 7 · Upstairs sockets · RCD ms</p>
            <p className="mt-0.5 text-[15px] font-semibold text-ink">22 ms</p>
            <p className="mt-1.5 text-[12.5px] text-muted">Two readings written: 22 and 27 ms.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

/** "Your photos aren't used to train our models." */
export function PrivacyVisual() {
  return (
    <div className="flex aspect-[16/10] items-center justify-center rounded-2xl bg-well p-6">
      <div className="w-full max-w-sm rounded-2xl border border-line bg-paper p-6 shadow-soft">
        <ShieldCheck className="h-7 w-7 text-ink" />
        <p className="mt-4 text-[16px] font-semibold text-ink">Your photos, your job</p>
        <ul className="mt-3 space-y-2 text-[14px] text-muted">
          <li className="flex gap-2">
            <CheckCircle className="mt-[2px] h-4 w-4 shrink-0 text-ink" weight="fill" />
            Read to fill in the certificate
          </li>
          <li className="flex gap-2">
            <CheckCircle className="mt-[2px] h-4 w-4 shrink-0 text-ink" weight="fill" />
            Kept with the job, if you choose
          </li>
          <li className="flex gap-2">
            <CheckCircle className="mt-[2px] h-4 w-4 shrink-0 text-ink" weight="fill" />
            Not used to train our models
          </li>
        </ul>
      </div>
    </div>
  );
}

/** A product screenshot on the site's recessed mat. */
export function Shot({ src, alt, ratio = "16 / 10", position = "object-left-top" }: { src: string; alt: string; ratio?: string; position?: string }) {
  return (
    <div className="rounded-2xl bg-well p-2 sm:p-3">
      <div className="relative w-full overflow-hidden rounded-xl border border-line bg-paper" style={{ aspectRatio: ratio }}>
        <Image src={src} alt={alt} fill unoptimized sizes="(max-width: 1024px) 100vw, 640px" className={cn("object-cover", position)} />
      </div>
    </div>
  );
}

/** A phone screenshot in a simple onyx frame. */
export function PhoneShot({ src, alt }: { src: string; alt: string }) {
  return (
    <div className="flex justify-center rounded-2xl bg-well px-6 py-8 sm:py-10">
      <div className="w-[230px] rounded-[30px] bg-ink p-[7px] shadow-lift sm:w-[260px]">
        <div className="relative aspect-[390/800] overflow-hidden rounded-[24px] bg-paper">
          <Image src={src} alt={alt} fill unoptimized sizes="260px" className="object-cover object-top" />
        </div>
      </div>
    </div>
  );
}
