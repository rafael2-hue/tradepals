/**
 * Notification badge for a nav item (WEB-182) — a **true red circle** with a white
 * count (equal width & height at 1–2 digits; "99+" past that), or a small red dot
 * when there's something new but no count is needed. Reusable across nav items
 * (Inbox unread, and later new leads/assignments etc.). Red is a notification
 * indicator only — blue stays money-only.
 */
export default function NavBadge({ count = 0, dot = false }: { count?: number; dot?: boolean }) {
  if (dot) {
    return <span className="ml-auto h-2 w-2 shrink-0 rounded-full bg-red-500" aria-hidden />;
  }
  if (count <= 0) return null;
  return (
    <span
      aria-label={`${count} unread`}
      className="ml-auto inline-flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold leading-none text-white"
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}
