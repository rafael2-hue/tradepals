/**
 * Small changelog source for the Help menu's "What's new" (WEB-122). Latest
 * first; the menu shows the top 3 inline. Keep entries short (one line each).
 */
export type ChangeEntry = { date: string; title: string };

export const CHANGELOG: ChangeEntry[] = [
  { date: "22 Jun 2026", title: "Cleaner borderless tables + tidier page headers" },
  { date: "21 Jun 2026", title: "New Inbox, resizable sidebar, one persistent canvas" },
  { date: "20 Jun 2026", title: "Network tab + the AI assistant" },
];
