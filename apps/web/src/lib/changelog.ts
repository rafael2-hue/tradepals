/**
 * Small changelog source for the Help menu's "What's new" (WEB-122/126). Latest
 * first; the menu shows the top 3 as a timeline. Keep each title a short one-liner.
 */
export type ChangeEntry = { date: string; title: string };

export const CHANGELOG: ChangeEntry[] = [
  { date: "30 Sep 2026", title: "Capture: photos in, certificate out" },
  { date: "22 Jun 2026", title: "Borderless tables + tidier headers" },
  { date: "21 Jun 2026", title: "Inbox, resizable sidebar, one canvas" },
  { date: "20 Jun 2026", title: "Network tab + the AI assistant" },
];
