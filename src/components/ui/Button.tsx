import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "dark" | "outline" | "ghost";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  // Blue is reserved for the money / primary conversion action.
  primary: "bg-brand-500 text-white shadow-soft hover:bg-brand-600",
  dark: "bg-ink text-white hover:bg-ink-700",
  outline: "border border-line bg-paper text-ink hover:border-ink/25 hover:bg-canvas",
  ghost: "text-ink hover:bg-ink/[0.05]",
};

const sizes: Record<Size, string> = {
  sm: "h-9 px-4 text-[14px]",
  md: "h-11 px-5 text-[15px]",
  lg: "h-[52px] px-7 text-[16px]",
};

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ComponentProps<"a"> & { variant?: Variant; size?: Size }) {
  return (
    <a
      className={cn(
        "group inline-flex select-none items-center justify-center gap-2 rounded-full font-medium tracking-tight transition-colors duration-200 ease-out",
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  );
}
