"use client";

import DisplayProperties from "./DisplayProperties";
import { useColumnVisibility } from "@/lib/use-column-visibility";
import { PROJECT_COLUMNS } from "@/lib/table-columns";

/**
 * Projects header action cluster (WEB-418) — the round sliders "Display" toggle that
 * holds the column show/hide options (folded out of the old floating "Display" pill in
 * the table body). Reads/writes the shared per-table column store, so toggling here
 * reflects in the ProjectsTable body live. Neutral icon, no blue (rule #6).
 */
const ROUND =
  "group/tip relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-ink/5 hover:text-ink data-[open]:bg-ink/5 data-[open]:text-ink";

export default function ProjectsToolbar() {
  const { isVisible, toggle, reset } = useColumnVisibility("projects", PROJECT_COLUMNS);
  return (
    <DisplayProperties
      columns={PROJECT_COLUMNS}
      isVisible={isVisible}
      toggle={toggle}
      reset={reset}
      buttonClassName={ROUND}
    />
  );
}
