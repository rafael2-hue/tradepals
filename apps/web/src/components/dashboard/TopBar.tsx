"use client";

import GlobalSearch from "./GlobalSearch";

/**
 * Control-center top bar (WEB-32). Global search only — the account menu moved
 * to the single top-left profile menu in the sidebar (WEB-78).
 */
export default function TopBar() {
  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b border-line bg-paper/90 px-4 backdrop-blur sm:px-6">
      <div className="flex-1">
        <GlobalSearch />
      </div>
    </header>
  );
}
