import Link from "next/link";

/**
 * Assistant launcher (WEB-94) — a floating button bottom-right of the dashboard,
 * replacing the nav entry + the robot icon. The mark is a custom "spark" (an AI
 * sparkle), not a robot.
 */
function SparkIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2.25c.45 4.2 1.8 5.55 6 6-4.2.45-5.55 1.8-6 6-.45-4.2-1.8-5.55-6-6 4.2-.45 5.55-1.8 6-6Z" />
      <path d="M18.75 13.5c.2 1.95.85 2.6 2.8 2.8-1.95.2-2.6.85-2.8 2.8-.2-1.95-.85-2.6-2.8-2.8 1.95-.2 2.6-.85 2.8-2.8Z" />
    </svg>
  );
}

export default function AssistantFab() {
  return (
    <Link
      href="/dashboard/assistant"
      aria-label="Assistant"
      title="Assistant"
      className="fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-brand-500 text-white shadow-lift transition-transform hover:scale-105 hover:bg-brand-600"
    >
      <SparkIcon />
    </Link>
  );
}
