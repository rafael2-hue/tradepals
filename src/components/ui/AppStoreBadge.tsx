import Image from "next/image";
import { cn } from "@/lib/cn";

type Size = "sm" | "md";

// Official Apple badge artwork is 320 x 108. Scale by height per size.
const HEIGHTS: Record<Size, number> = { md: 52, sm: 40 };
const RATIO = 320 / 108;

/**
 * "Download on the App Store" — Apple's official badge artwork
 * (public/app-store-badge.png). Keep it on light backgrounds per Apple's
 * marketing guidelines.
 */
export function AppStoreBadge({
  href = "#",
  size = "md",
  className,
}: {
  href?: string;
  size?: Size;
  className?: string;
}) {
  const h = HEIGHTS[size];
  const w = Math.round(h * RATIO);
  return (
    <a
      href={href}
      aria-label="Download on the App Store"
      className={cn(
        "inline-block transition-opacity duration-200 ease-out hover:opacity-90",
        className,
      )}
    >
      <Image
        src="/app-store-badge.png"
        alt="Download on the App Store"
        width={w}
        height={h}
        quality={100}
        priority
        className="block h-auto w-auto"
        style={{ height: h, width: w }}
      />
    </a>
  );
}
