/**
 * HUMAN / MACHINE toggle — the reserved slot (docs/marketing-site-v2.md §8.1).
 *
 * **Inert placeholder.** It holds its final size and position, top-right of the
 * top bar, so wiring the machine view in phase 2 (ticket 13) can't shift the
 * layout. It renders no button and takes no focus, because nothing is behind it
 * yet: MACHINE will re-render the page as plain markdown on a dark surface with a
 * copy-to-clipboard action and the agent boundary note. Do not make this
 * interactive until that view exists.
 */
export default function ViewToggleSlot() {
  return (
    <div
      role="group"
      aria-label="Page view (machine view coming soon)"
      title="Machine view is coming"
      className="hidden select-none items-center gap-0.5 rounded-xl border border-line bg-paper p-0.5 lg:flex"
    >
      <span className="rounded-lg bg-canvas px-2 py-1 text-[11px] font-medium text-ink">HUMAN</span>
      <span className="px-2 py-1 text-[11px] font-medium text-faint">MACHINE</span>
    </div>
  );
}
