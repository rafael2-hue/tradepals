import {
  LayoutDashboard,
  Briefcase,
  FileText,
  Receipt,
  ShieldCheck,
  Contact,
  Share2,
  Wallet,
  BarChart3,
  Users,
  Sparkles,
  Plug,
  Code2,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { deriveAccess, type AuthCtx } from "@/lib/access";

/**
 * The 12 control-center tabs (WEB-32). Each declares how it's gated; the shell
 * renders only the tabs the signed-in account's tier + role can see, so the
 * sidebar matches the package + permissions from day one.
 *
 * `ticket` points at the WEB issue that builds the tab out — until then the
 * route is a stub. Settings lives in the top-bar account menu, not here.
 */
export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  ticket: string;
  /** Grouping: "work"/"tools" render in the sidebar (WEB-74); "account" renders
   *  in the top-left profile menu instead of the sidebar (WEB-78). */
  section: "work" | "tools" | "account";
  /** Kept in NAV for route gating (requireTabAccess) + ALL_NAV_HREFS, but not
   *  rendered in the sidebar — folded into another tab's views (WEB-74 Pipeline). */
  hidden?: boolean;
  /** Visible to this account? Defaults to always-on when omitted. */
  show?: (a: ReturnType<typeof deriveAccess>) => boolean;
};

const NAV: NavItem[] = [
  // ── My Work: the day-to-day workflow ──────────────────────────────────────
  { href: "/dashboard", label: "Home", icon: LayoutDashboard, ticket: "WEB-33", section: "work" },
  // Jobs/Quotes/Invoices are one record at different stages — surfaced as the
  // Pipeline tab with stage views (WEB-74). Quotes + Invoices stay in NAV
  // (hidden) so their detail/new routes keep their gating; their list routes
  // redirect into the matching Pipeline stage.
  { href: "/dashboard/jobs", label: "Pipeline", icon: Briefcase, ticket: "WEB-33", section: "work" },
  { href: "/dashboard/quotes", label: "Quotes", icon: FileText, ticket: "WEB-33", section: "work", hidden: true },
  {
    href: "/dashboard/invoices",
    label: "Invoices",
    icon: Receipt,
    ticket: "WEB-36",
    section: "work",
    hidden: true,
    show: (a) => a.can("view_financials"),
  },
  {
    href: "/dashboard/certificates",
    label: "Certificates",
    icon: ShieldCheck,
    ticket: "WEB-41",
    section: "work",
    show: (a) => a.hasFeature("certificates"),
  },
  { href: "/dashboard/customers", label: "Customers", icon: Contact, ticket: "WEB-33", section: "work" },
  { href: "/dashboard/tools", label: "Tools", icon: Wrench, ticket: "WEB-99", section: "work" },

  // ── More Tools: run-the-business depth ────────────────────────────────────
  // Assistant is a floating button (bottom-right), not a nav item — WEB-94.
  {
    href: "/dashboard/network",
    label: "Network",
    icon: Share2,
    ticket: "WEB-33",
    section: "tools",
    show: (a) => a.can("pass_leads"),
  },
  {
    href: "/dashboard/money",
    label: "Money & payouts",
    icon: Wallet,
    ticket: "WEB-36",
    section: "account",
    show: (a) => a.can("view_payouts"),
  },
  {
    href: "/dashboard/reporting",
    label: "Reporting",
    icon: BarChart3,
    ticket: "WEB-34",
    section: "tools",
    show: (a) => a.isAdmin,
  },
  {
    href: "/dashboard/team",
    label: "Team",
    icon: Users,
    ticket: "WEB-35",
    section: "account",
    show: (a) => a.isAdmin,
  },
  {
    href: "/dashboard/ai-training",
    label: "AI training",
    icon: Sparkles,
    ticket: "WEB-44",
    section: "tools",
    show: (a) => a.hasFeature("ai_training") && a.can("train_ai"),
  },
  {
    href: "/dashboard/integrations",
    label: "Integrations",
    icon: Plug,
    ticket: "WEB-43",
    section: "account",
    show: (a) => a.can("accounting"),
  },
  {
    href: "/dashboard/developers",
    label: "Developers",
    icon: Code2,
    ticket: "SPT-406",
    section: "account",
    show: (a) => a.isAdmin,
  },
];

/** Tabs visible to the given account, in order. */
export function visibleNav(ctx: AuthCtx): NavItem[] {
  const access = deriveAccess(ctx);
  return NAV.filter((item) => (item.show ? item.show(access) : true));
}

export const SECTION_LABELS: Record<"work" | "tools", string> = {
  work: "My Work",
  tools: "More Tools",
};

/** Visible nav grouped into the WEB-74 sidebar sections (empty groups dropped). */
export function visibleNavSections(
  ctx: AuthCtx,
): { key: "work" | "tools"; label: string; items: NavItem[] }[] {
  const visible = visibleNav(ctx);
  return (["work", "tools"] as const)
    .map((key) => ({ key, label: SECTION_LABELS[key], items: visible.filter((i) => i.section === key && !i.hidden) }))
    .filter((s) => s.items.length > 0);
}

/** Account-area tabs shown in the top-left profile menu, not the sidebar (WEB-78). */
export function accountNav(ctx: AuthCtx): NavItem[] {
  return visibleNav(ctx).filter((i) => i.section === "account");
}

/** All tab hrefs (used to gate stub routes from being reached when hidden). */
export const ALL_NAV_HREFS = NAV.map((n) => n.href);
