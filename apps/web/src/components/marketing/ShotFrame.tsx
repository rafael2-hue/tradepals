import Image from "next/image";
import { cn } from "@/lib/cn";

/**
 * The app-screenshot frame. One padding treatment for every shot on the site: a
 * recessed neutral mat (`bg-well`) with the screenshot inset inside it at the
 * softer marketing radius.
 *
 * It handles BOTH states. With `src` it renders the image; without one it renders
 * a labelled placeholder **in the same aspect-ratio box**, so a screenshot that
 * hasn't been captured yet never shifts the layout and the gap is obvious in
 * review rather than invisible. That means a page can be built and read before
 * the assets pass lands (plan phase 1, ticket 11).
 */
type Props = {
  /** e.g. "/features/inbox.png". Omit until the screenshot exists. */
  src?: string;
  /** What the screenshot shows — the alt text, and the placeholder's label. */
  label: string;
  /** Extra guidance for whoever captures the shot. Placeholder only. */
  hint?: string;
  /** CSS aspect-ratio for the frame. Keep one value per row of shots. */
  ratio?: string;
  /** `mat` = recessed mat + inset (default) · `bare` = no mat, image only. */
  frame?: "mat" | "bare";
  /** Above-the-fold shots only. */
  priority?: boolean;
  className?: string;
};

export default function ShotFrame({
  src,
  label,
  hint,
  ratio = "16 / 10",
  frame = "mat",
  priority = false,
  className,
}: Props) {
  return (
    <div
      className={cn(
        "w-full",
        frame === "mat" && "rounded-2xl bg-well p-2 sm:p-3",
        className,
      )}
    >
      <div
        className="relative w-full overflow-hidden rounded-xl bg-paper"
        style={{ aspectRatio: ratio }}
      >
        {src ? (
          <Image
            src={src}
            alt={label}
            fill
            unoptimized
            priority={priority}
            sizes="(max-width: 1024px) 100vw, 1000px"
            className="object-cover object-top"
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 border border-dashed border-line px-6 text-center">
            <span className="text-[14px] font-medium text-muted">{label}</span>
            <span className="text-[12.5px] leading-relaxed text-faint">
              {hint ?? "Screenshot to add"}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
