import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { CheckCircle, type LucideIcon } from "@/lib/icons";
import { cn } from "@/lib/cn";

/**
 * The scene kit — the pieces every marketing picture is built from (Gmail's
 * framework, remixed): real TradePals UI simplified to grey bars, two or three
 * cards overlapping at different depths, a soft colour shape behind them, ONE
 * readable phrase that carries the point, ONE accent object, real photos where they
 * help, and motion that plays the moment through once (styles: globals.css
 * "Marketing scenes").
 *
 * Everything is sized in `cqw` (percent of the stage width) so a scene scales as one
 * picture. Colour (founder, 3 Oct 2026 — CLAUDE.md #2's illustration exception):
 * the `Hue`s below — hi-vis amber, earth green, warning coral, AI violet — each with
 * a soft tint. Blue (`money`) still means money and nothing else. The cards
 * themselves stay the app's white / grey / onyx, so the product reads as itself.
 */

type Vars = Record<`--${string}`, string | number | undefined>;
const css = (o: CSSProperties & Vars) => o as CSSProperties;
const pct = (n?: number) => (n == null ? undefined : `${n}%`);

export type Enter = "rise" | "pop" | "fade" | "left" | "right" | "drop";
export type Hue = "amber" | "green" | "coral" | "violet";

/* Literal class names, so Tailwind sees every one of them. */
const SOLID: Record<Hue, string> = {
  amber: "bg-scene-amber",
  green: "bg-scene-green",
  coral: "bg-scene-coral",
  violet: "bg-scene-violet",
};
const SOFT: Record<Hue, string> = {
  amber: "bg-scene-amber-soft",
  green: "bg-scene-green-soft",
  coral: "bg-scene-coral-soft",
  violet: "bg-scene-violet-soft",
};
const TEXT: Record<Hue, string> = {
  amber: "text-scene-amber",
  green: "text-scene-green",
  coral: "text-scene-coral",
  violet: "text-scene-violet",
};

/**
 * One piece of a scene, placed in % of the stage. It enters with `enter`, `at`
 * seconds after the scene starts; `float` adds the slow idle bob (a number offsets
 * its phase so neighbours don't bob in step).
 */
export function Layer({
  x,
  y,
  r,
  b,
  w,
  h,
  z,
  at = 0,
  enter = "rise",
  float,
  rotate,
  className,
  children,
}: {
  x?: number;
  y?: number;
  r?: number;
  b?: number;
  w?: number;
  h?: number;
  z?: number;
  at?: number;
  enter?: Enter;
  float?: boolean | number;
  rotate?: number;
  className?: string;
  children?: ReactNode;
}) {
  const bob = float === undefined || float === false ? null : typeof float === "number" ? float : 0;
  return (
    <div
      className={cn("absolute s-in", `s-${enter}`, className)}
      style={css({
        left: pct(x),
        top: pct(y),
        right: pct(r),
        bottom: pct(b),
        width: pct(w),
        height: pct(h),
        zIndex: z,
        rotate: rotate ? `${rotate}deg` : undefined,
        "--at": `${at}s`,
      })}
    >
      {bob === null ? children : <div className="s-float h-full" style={css({ "--at": `${at + bob}s` })}>{children}</div>}
    </div>
  );
}

/**
 * A soft colour shape behind the cards — Gmail's tinted circles and blocks. It is
 * what gives a scene its colour without colouring the product UI itself.
 */
export function Backdrop({
  hue,
  x,
  y,
  w,
  h,
  round = "box",
  at = 0,
  float,
}: {
  hue: Hue;
  x: number;
  y: number;
  w: number;
  h: number;
  round?: "box" | "full";
  at?: number;
  float?: number;
}) {
  return (
    <Layer x={x} y={y} w={w} h={h} at={at} enter="fade" float={float} z={0}>
      <span className={cn("block h-full w-full", SOFT[hue], round === "full" ? "rounded-full" : "rounded-[5cqw]")} />
    </Layer>
  );
}

/** A white UI surface — the app's card, at the marketing radius. */
export function Card({
  lift,
  className,
  style,
  children,
}: {
  lift?: boolean;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-[2.2cqw] border border-line bg-paper",
        lift ? "shadow-lift" : "shadow-soft",
        className,
      )}
      style={style}
    >
      {children}
    </div>
  );
}

const TONES = {
  line: "bg-line",
  well: "bg-well",
  faint: "bg-faint",
  muted: "bg-muted",
  ink: "bg-ink",
} as const;

/** A line of text the picture doesn't need you to read. `w` in cqw (or any CSS width). */
export function Bar({
  w = 20,
  h = 1.2,
  tone = "line",
  className,
}: {
  w?: number | string;
  h?: number;
  tone?: keyof typeof TONES | Hue;
  className?: string;
}) {
  const fill = tone in TONES ? TONES[tone as keyof typeof TONES] : SOLID[tone as Hue];
  return (
    <span
      className={cn("block shrink-0 rounded-[0.6cqw]", fill, className)}
      style={{ width: typeof w === "number" ? `${w}cqw` : w, height: `${h}cqw` }}
    />
  );
}

/** A row of a card: a hairline above, padding in cqw. */
export function Row({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn("flex items-center border-t border-line", className)} style={{ gap: "2.2cqw", padding: "2.3cqw 3.6cqw" }}>
      {children}
    </div>
  );
}

const AVATAR_NEUTRAL = {
  ink: "bg-ink text-paper",
  dark: "bg-ink-700 text-paper",
  muted: "bg-muted text-paper",
  well: "bg-well text-ink",
} as const;

/**
 * A person: their photo when we have one we're allowed to use, otherwise their
 * initials on a colour — the way Gmail shows a contact without a picture.
 */
export function Avatar({
  initials,
  photo,
  size = 5,
  tone = "violet",
  className,
}: {
  initials: string;
  photo?: string;
  size?: number;
  tone?: keyof typeof AVATAR_NEUTRAL | Hue;
  className?: string;
}) {
  const fill = tone in AVATAR_NEUTRAL ? AVATAR_NEUTRAL[tone as keyof typeof AVATAR_NEUTRAL] : cn(SOLID[tone as Hue], "text-white");
  return (
    <span
      className={cn("relative flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold tracking-[-0.02em]", fill, className)}
      style={{ width: `${size}cqw`, height: `${size}cqw`, fontSize: `${size * 0.36}cqw` }}
    >
      {photo ? <Image src={photo} alt="" fill unoptimized sizes="96px" className="object-cover" /> : initials}
    </span>
  );
}

/**
 * A floating label — Gmail's "Suggested reply" chip. Keep it to two or three words.
 * A hue gives the soft tinted chip with a coloured icon; `solid` fills it.
 */
export function Chip({
  icon: Icon,
  tone = "paper",
  solid,
  className,
  children,
}: {
  icon?: LucideIcon;
  tone?: "paper" | "ink" | "money" | Hue;
  solid?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const hue = tone !== "paper" && tone !== "ink" && tone !== "money" ? (tone as Hue) : null;
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-[1.4cqw] font-medium leading-none shadow-lift",
        tone === "paper" && "border border-line bg-paper text-ink",
        tone === "ink" && "bg-ink text-paper",
        tone === "money" && "bg-brand-500 text-white",
        hue && (solid ? cn(SOLID[hue], "text-white") : cn(SOFT[hue], "text-ink")),
        className,
      )}
      style={{ gap: "1.1cqw", padding: "1.3cqw 1.9cqw", fontSize: "2.25cqw" }}
    >
      {Icon ? <Icon className={cn("h-[1.25em] w-[1.25em] shrink-0", hue && !solid && TEXT[hue])} /> : null}
      {children}
    </span>
  );
}

/**
 * The scene's ONE accent object — Gmail's sparkle, padlock or camera. A hue, onyx,
 * or blue when the moment is money. `press` makes it tap itself now and then.
 */
export function Accent({
  icon: Icon,
  size = 10,
  tone = "ink",
  press,
  at = 0,
}: {
  icon: LucideIcon;
  size?: number;
  tone?: "ink" | "money" | Hue;
  press?: boolean;
  at?: number;
}) {
  return (
    <span
      className={cn(
        "flex items-center justify-center rounded-[2.2cqw] shadow-lift",
        tone === "money" ? "bg-brand-500 text-white" : tone === "ink" ? "bg-ink text-paper" : cn(SOLID[tone as Hue], "text-white"),
        press && "s-press",
      )}
      style={css({ width: `${size}cqw`, height: `${size}cqw`, fontSize: `${size * 0.46}cqw`, "--at": `${at}s` })}
    >
      <Icon className="h-[1em] w-[1em]" weight="bold" />
    </span>
  );
}

/** A small icon on a soft colour tile — how a row shows what kind of thing it is. */
export function Glyph({ icon: Icon, hue, size = 5 }: { icon: LucideIcon; hue?: Hue; size?: number }) {
  return (
    <span
      className={cn("flex shrink-0 items-center justify-center rounded-[1.1cqw]", hue ? cn(SOFT[hue], TEXT[hue]) : "bg-well text-ink")}
      style={{ width: `${size}cqw`, height: `${size}cqw`, fontSize: `${size * 0.5}cqw` }}
    >
      <Icon className="h-[1em] w-[1em]" />
    </span>
  );
}

/** A filled tick — a part that's been checked. Green, like a pass. */
export function Tick({ size = 3.2, tone = "green", className }: { size?: number; tone?: "ink" | Hue; className?: string }) {
  return (
    <CheckCircle
      weight="fill"
      className={cn("shrink-0", tone === "ink" ? "text-ink" : TEXT[tone], className)}
      style={{ width: `${size}cqw`, height: `${size}cqw` }}
    />
  );
}

/** An empty circle — a part still to come. */
export function Pending({ size = 3.2 }: { size?: number }) {
  return (
    <span
      className="block shrink-0 rounded-full border-line"
      style={{ width: `${size}cqw`, height: `${size}cqw`, borderWidth: "0.35cqw" }}
    />
  );
}

/** A status dot in a hue; `live` makes it pulse. */
export function Dot({ hue, live, size = 1.3 }: { hue: Hue; live?: boolean; size?: number }) {
  return <span className={cn("block shrink-0 rounded-full", SOLID[hue], live && "s-pulse")} style={{ width: `${size}cqw`, height: `${size}cqw` }} />;
}

/**
 * A photo in a white border, the way it sits in Capture. Without `crop` it covers
 * the frame. `crop` zooms into the source: the image box is placed at x%/y% of the
 * frame, `w`% wide (sources are 4:3), and children are drawn in the image box's own
 * coordinates, so a ring placed on a reading stays on it at every size.
 */
export function Photo({
  src,
  ratio = "4 / 3",
  crop,
  border = 1.1,
  lift,
  priority,
  className,
  children,
}: {
  src: string;
  ratio?: string;
  crop?: { x: number; y: number; w: number };
  border?: number;
  lift?: boolean;
  priority?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const img = (
    <Image src={src} alt="" fill unoptimized priority={priority} sizes="(max-width: 1024px) 100vw, 700px" className="object-cover" />
  );
  return (
    <div
      className={cn("overflow-hidden border-paper bg-well", lift ? "shadow-lift" : "shadow-soft", className)}
      style={{ borderWidth: `${border}cqw`, borderRadius: "2.2cqw" }}
    >
      <div className="relative overflow-hidden" style={{ aspectRatio: ratio, borderRadius: "1.2cqw" }}>
        {crop ? (
          <div className="absolute" style={{ left: `${crop.x}%`, top: `${crop.y}%`, width: `${crop.w}%`, aspectRatio: "4 / 3" }}>
            {img}
            {children}
          </div>
        ) : (
          <>
            {img}
            {children}
          </>
        )}
      </div>
    </div>
  );
}

/**
 * A ring around something on a photo or a card: "this one". Violet when the AI found
 * it, amber (dashed) when it wants a second look, onyx otherwise. Drawn in at `at`.
 */
export function Ring({
  x,
  y,
  w,
  h,
  at = 0,
  hop,
  dashed,
  tone = "ink",
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  at?: number;
  hop?: boolean;
  dashed?: boolean;
  tone?: "ink" | Hue;
}) {
  const place = css({ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%`, "--at": `${at}s` });
  const color = tone === "ink" ? "text-ink" : TEXT[tone];
  if (dashed) {
    return (
      <svg className={cn("absolute overflow-visible s-in", color, hop ? "s-hop" : "s-draw")} style={place} aria-hidden>
        <rect x="0" y="0" width="100%" height="100%" rx="6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeDasharray="5 4" className="s-dash" />
      </svg>
    );
  }
  return (
    <span
      className={cn("absolute rounded-[0.9cqw] s-in", color, hop ? "s-hop" : "s-draw")}
      style={{ ...place, boxShadow: "0 0 0 0.5cqw currentColor" }}
    />
  );
}

/** A soft violet band sweeping down a photo while the AI reads it. */
export function Scan({ at = 0 }: { at?: number }) {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <span
        className="s-scan absolute inset-x-0 top-0 h-[20%] bg-scene-violet"
        style={css({
          "--at": `${at}s`,
          opacity: 0.22,
          maskImage: "linear-gradient(to bottom, transparent, black 60%, transparent)",
          WebkitMaskImage: "linear-gradient(to bottom, transparent, black 60%, transparent)",
        })}
      />
    </span>
  );
}

/** Text that types itself in at `at` (n = roughly its character count). */
export function Typed({
  at = 0,
  n = 8,
  dur,
  className,
  children,
}: {
  at?: number;
  n?: number;
  dur?: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn("s-in s-type inline-block", className)}
      style={css({ "--at": `${at}s`, "--n": n, "--dur": `${dur ?? Math.max(0.35, n * 0.07)}s` })}
    >
      {children}
    </span>
  );
}

/** A blinking text caret. */
export function Caret({ h = 3, at = 0 }: { h?: number; at?: number }) {
  return (
    <span
      className="s-blink inline-block bg-scene-violet align-middle"
      style={css({ width: "0.35cqw", height: `${h}cqw`, marginLeft: "0.3cqw", "--at": `${at}s` })}
    />
  );
}

/** A progress bar whose colour part grows in at `at`. `value` is 0–100. */
export function Progress({
  value,
  at = 0,
  dur,
  h = 1,
  tone = "green",
}: {
  value: number;
  at?: number;
  dur?: number;
  h?: number;
  tone?: "ink" | Hue;
}) {
  return (
    <span className="block overflow-hidden rounded-[0.6cqw] bg-line" style={{ height: `${h}cqw` }}>
      <span
        className={cn("s-in s-grow block h-full rounded-[0.6cqw]", tone === "ink" ? "bg-ink" : SOLID[tone])}
        style={css({ width: `${value}%`, "--at": `${at}s`, "--dur": `${dur ?? 1}s` })}
      />
    </span>
  );
}

/** A small type size, in cqw, for the scene's few readable words. */
export function T({
  s = 2.3,
  tone = "ink",
  weight = "medium",
  className,
  children,
}: {
  s?: number;
  tone?: "ink" | "muted" | "faint" | "paper" | Hue;
  weight?: "normal" | "medium" | "semibold";
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "block leading-tight",
        tone === "ink" && "text-ink",
        tone === "muted" && "text-muted",
        tone === "faint" && "text-faint",
        tone === "paper" && "text-paper",
        tone !== "ink" && tone !== "muted" && tone !== "faint" && tone !== "paper" && TEXT[tone as Hue],
        weight === "medium" && "font-medium",
        weight === "semibold" && "font-semibold tracking-[-0.01em]",
        className,
      )}
      style={{ fontSize: `${s}cqw` }}
    >
      {children}
    </span>
  );
}
