import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

/**
 * Shared dashboard action button (WEB-437) — the one small, clean action-button
 * look, standardised from the certificate header (CertHeaderActions.tsx, the
 * founder's reference). Three variants only, per design rule #13:
 *
 *   • utility  — just the word (and its icon), no border or shadow; a light grey
 *                background on hover (founder, 9 Oct 2026). Secondary actions.
 *   • primary  — Onyx fill (`bg-ink`/`text-paper`, both invert by theme — WEB-307).
 *                Non-money primaries: Create, Save, Mark complete, etc.
 *   • money    — Blue fill (`bg-brand-500`). Blue is money-only (#2) — Send invoice,
 *                Mark as paid, Download-a-paid-artifact, etc.
 *   • danger   — Red fill, for destructive CONFIRM actions only (Delete in a confirm
 *                dialog). Same geometry as the others — it's the restrained-red accent
 *                (rule #18), not a fourth style in the primary hierarchy (#13).
 *
 * Sizing/padding/weight/radius match the cert Save & Download buttons exactly:
 * h-7 · px-3 · text-[12px] · font-medium · rounded-md (near-square #8). No shadows.
 *
 * The default export renders a native <button>. For non-button elements that need
 * the same look — a Next <Link>, a Menu trigger — apply `buttonClass(variant)` to
 * their className instead.
 */

export type ButtonVariant = "utility" | "primary" | "money" | "danger";

const BASE =
  "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md px-3 text-[12px] font-medium no-underline transition-colors disabled:opacity-60";

const VARIANTS: Record<ButtonVariant, string> = {
  utility: "text-ink hover:bg-ink/5",
  primary: "bg-ink text-paper hover:bg-ink-700",
  money: "bg-brand-500 text-white hover:bg-brand-600",
  danger: "bg-red-600 text-white hover:bg-red-700",
};

/** The shared button class string — for a <button>, a Next <Link>, or a Menu trigger. */
export function buttonClass(variant: ButtonVariant = "utility", className?: string) {
  return cn(BASE, VARIANTS[variant], className);
}

export default function Button({
  variant = "utility",
  type = "button",
  className,
  ...props
}: ComponentProps<"button"> & { variant?: ButtonVariant }) {
  return <button type={type} className={buttonClass(variant, className)} {...props} />;
}
