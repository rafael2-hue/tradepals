import Image from "next/image";
import { Check, CheckCircle, ShieldCheck } from "@/lib/icons";
import { cn } from "@/lib/cn";

/**
 * The homepage's Capture pictures. Real product screenshots carry the detail (see
 * /public/capture/shots, taken from /demo/capture); these compositions carry the
 * idea at a size a screenshot can't — the way Gmail's page draws its UI.
 *
 * Marketing-gate safe: white / greys / onyx only (rule #2). No amber, no green —
 * a flagged value is marked with an onyx outline here, and ticks are onyx.
 */

/**
 * The Capture scene (hero). Built the way Gmail's page draws its product: real UI,
 * simplified to grey bars, two overlapping cards and one accent. The handwritten
 * Zs on the photo is ringed, and the same reading is ringed where it lands on the
 * certificate — that match is the whole story, so it's the only readable value.
 * Sized in container units so it scales as one picture from phone to desktop.
 */
export function HeroVisual({ className }: { className?: string }) {
  return (
    <div className={cn("relative mx-auto aspect-[10/9] w-full max-w-[560px] [container-type:inline-size]", className)} aria-hidden>
      {/* The photo: the test sheet, zoomed in on the circuit rows. */}
      <div className="absolute left-0 top-0 w-[54%] overflow-hidden rounded-[2.5cqw] border-[1.2cqw] border-paper bg-well shadow-soft">
        <div className="relative aspect-[4/5] overflow-hidden">
          <div className="absolute left-[-62%] top-[-8%] aspect-[4/3] w-[230%]">
            <Image src="/capture/sample-sheet.svg" alt="" fill unoptimized className="object-cover" sizes="560px" />
            {/* The reading Capture picked up: row 2, Zs 0.45. */}
            <span className="absolute left-[44.6%] top-[34.6%] h-[5.4%] w-[7.4%] rounded-[1cqw] ring-[0.5cqw] ring-ink" />
          </div>
        </div>
      </div>

      {/* The certificate, filling in. */}
      <div className="absolute bottom-0 right-0 w-[62%] rounded-[2.5cqw] border border-line bg-paper shadow-lift">
        <div className="flex items-center justify-between px-[4cqw] pb-[2.6cqw] pt-[3.4cqw]">
          <span className="text-[2.3cqw] font-semibold text-ink">Condition Report</span>
          <span className="h-[1.2cqw] w-[11cqw] rounded-full bg-line" />
        </div>
        {/* Parts already ticked. */}
        {[38, 30].map((w) => (
          <div key={w} className="flex items-center gap-[2.4cqw] border-t border-line px-[4cqw] py-[2.6cqw]">
            <CheckCircle className="h-[3.4cqw] w-[3.4cqw] shrink-0 text-ink" weight="fill" />
            <span className="h-[1.3cqw] rounded-full bg-line" style={{ width: `${w}cqw` }} />
          </div>
        ))}
        {/* The part being checked: the ringed reading from the photo. */}
        <div className="border-t border-line bg-canvas px-[4cqw] py-[3.2cqw]">
          <p className="text-[2.1cqw] font-medium text-faint">Circuit 2 · Kitchen sockets</p>
          <div className="mt-[2.2cqw] flex gap-[2cqw]">
            <span className="rounded-[1.2cqw] bg-paper px-[2.4cqw] py-[1.6cqw] ring-[0.5cqw] ring-ink">
              <span className="block text-[1.9cqw] font-medium text-faint">Zs</span>
              <span className="block text-[3.6cqw] font-semibold leading-tight tracking-[-0.02em] text-ink">0.45 Ω</span>
            </span>
            {[0, 1].map((i) => (
              <span key={i} className="flex flex-1 flex-col justify-center gap-[1.4cqw] rounded-[1.2cqw] border border-line bg-paper px-[2.4cqw]">
                <span className="h-[1.1cqw] w-[45%] rounded-full bg-line" />
                <span className="h-[1.6cqw] w-[70%] rounded-full bg-line" />
              </span>
            ))}
          </div>
        </div>
        {/* Parts still to come. */}
        {[34, 26].map((w) => (
          <div key={w} className="flex items-center gap-[2.4cqw] border-t border-line px-[4cqw] py-[2.6cqw]">
            <span className="h-[3.4cqw] w-[3.4cqw] shrink-0 rounded-full border-[0.35cqw] border-line" />
            <span className="h-[1.3cqw] rounded-full bg-line" style={{ width: `${w}cqw` }} />
          </div>
        ))}
      </div>

      {/* The one accent: the tick that moves the check on. */}
      <span className="absolute bottom-[28%] right-[-2%] flex h-[10cqw] w-[10cqw] items-center justify-center rounded-[2.2cqw] bg-ink text-paper shadow-lift">
        <Check className="h-[4.6cqw] w-[4.6cqw]" weight="bold" />
      </span>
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
