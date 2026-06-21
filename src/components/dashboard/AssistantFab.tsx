import Link from "next/link";

/**
 * Assistant launcher (WEB-94) — a floating button pinned to the bottom-right of
 * the dashboard. The mark is a custom "orb" (a main sphere + a small orbiting
 * one) drawn here — not a stock icon, not a robot.
 */
function OrbMark() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="10.5" cy="13.5" r="6.4" />
      <circle cx="18.2" cy="6.4" r="2.6" />
    </svg>
  );
}

export default function AssistantFab() {
  return (
    <Link
      href="/dashboard/assistant"
      aria-label="Assistant"
      title="Assistant"
      className="fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-brand-500 text-white shadow-lift transition-transform hover:scale-105 hover:bg-brand-600"
    >
      <OrbMark />
    </Link>
  );
}
