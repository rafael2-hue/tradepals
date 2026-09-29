/**
 * Tiny Stripe-style sparkline (WEB-33) — pure SVG, no interactivity, so it
 * renders on the server. Normalised to the series min/max; a flat/empty series
 * draws an honest baseline.
 */
export default function Sparkline({
  values,
  color = "var(--color-brand-500)",
  className = "",
}: {
  values: number[];
  color?: string;
  className?: string;
}) {
  const n = values.length;
  const W = 100;
  const H = 32;
  const pad = 3;

  let d: string;
  if (n < 2) {
    d = `M0 ${H / 2} L${W} ${H / 2}`;
  } else {
    const max = Math.max(...values);
    const min = Math.min(...values);
    const span = max - min || 1;
    const points = values.map((v, i) => {
      const x = (i / (n - 1)) * W;
      const y = H - pad - ((v - min) / span) * (H - pad * 2);
      return `${x.toFixed(2)} ${y.toFixed(2)}`;
    });
    d = `M${points.join(" L")}`;
  }

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      className={`h-8 w-full ${className}`}
      aria-hidden
    >
      <path d={d} fill="none" stroke={color} strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
