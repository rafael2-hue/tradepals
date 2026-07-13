import type { CSSProperties, ReactNode } from "react";

/**
 * The shared stage every illustration sits on (WEB-314): faint dot grid +
 * a soft `ink` glow behind the focal point, and an optional blueprint-corner
 * title block (hero only). The frame carries the img role/label; everything
 * inside is presentational. Spec: docs/illustration-system.md
 */
export default function IlloFrame({
  label,
  children,
  glowX = "50%",
  glowY = "50%",
  sheet,
  className,
}: {
  label: string;
  children: ReactNode;
  /** Centre of the glow, as percentages of the frame. */
  glowX?: string;
  glowY?: string;
  /** Blueprint title-block text, e.g. "TradePals · SHT 01 · REV A". */
  sheet?: string;
  className?: string;
}) {
  return (
    <div
      role="img"
      aria-label={label}
      className={className ? `illo-frame ${className}` : "illo-frame"}
      style={{ "--illo-glow-x": glowX, "--illo-glow-y": glowY } as CSSProperties}
    >
      <div aria-hidden className="illo-dots" />
      <div aria-hidden className="illo-glow" />
      {children}
      {sheet ? (
        <div aria-hidden className="illo-sheet">
          {sheet}
        </div>
      ) : null}
    </div>
  );
}
