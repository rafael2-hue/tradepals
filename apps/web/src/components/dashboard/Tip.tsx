/**
 * The name of an icon button, shown in a small black label while the pointer rests on
 * it (Square-style, founder 9 Oct 2026). Put it inside the button and give the button
 * `relative group/tip`. It reads the button's hover and keyboard focus, hides while the
 * button's menu is open, and never shows on touch screens (Tailwind's hover is
 * pointer-only). In the black sidebar the tokens invert, so it shows white there.
 *
 * Keep the button's `aria-label`; drop its `title` so the browser doesn't add a second
 * label.
 */
export default function Tip({
  label,
  side = "bottom",
  align = "center",
}: {
  label: string;
  side?: "top" | "bottom" | "right";
  align?: "center" | "start" | "end";
}) {
  const pos = side === "right" ? "left-full ml-2" : side === "top" ? "bottom-full mb-2" : "top-full mt-2";
  const al =
    side === "right"
      ? "top-1/2 -translate-y-1/2"
      : align === "center"
        ? "left-1/2 -translate-x-1/2"
        : align === "end"
          ? "right-0"
          : "left-0";
  return (
    <span
      role="tooltip"
      className={`pointer-events-none absolute z-50 whitespace-nowrap rounded-md bg-ink px-2 py-1.5 text-[12px] font-medium leading-none text-paper opacity-0 transition-opacity duration-150 group-hover/tip:opacity-100 group-hover/tip:delay-300 group-focus-visible/tip:opacity-100 group-data-[open]/tip:opacity-0! ${pos} ${al}`}
    >
      {label}
    </span>
  );
}
