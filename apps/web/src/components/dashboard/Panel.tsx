/**
 * Panel (WEB-84) — a white rounded surface that floats on the tinted canvas.
 * Content + scroll live inside the panel; the canvas behind it never moves.
 * Pass sizing/scroll via className (e.g. "flex-1 lg:min-h-0 lg:overflow-y-auto").
 */
export default function Panel({
  className = "",
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`rounded-2xl border border-line bg-paper shadow-soft ${className}`}>{children}</div>
  );
}
