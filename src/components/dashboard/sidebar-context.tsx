"use client";

import { createContext, useContext } from "react";

/**
 * Shares the sidebar's collapsed (icon-rail) state from AppShell down to the
 * sidebar sub-components — ProfileMenu · GlobalSearch · DashboardNav/NavLink ·
 * SettingsNav · FeedbackButton · HelpMenu · the Ask-SPARK launcher — so each
 * renders icon-only in the ~56px rail. The mobile drawer instance always provides
 * `false` (the rail is desktop-only; the drawer stays full-width).
 */
export const SidebarCtx = createContext<{ collapsed: boolean }>({ collapsed: false });

export function useSidebarCollapsed() {
  return useContext(SidebarCtx).collapsed;
}
