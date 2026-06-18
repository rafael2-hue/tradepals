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
  /** Visible to this account? Defaults to always-on when omitted. */
  show?: (a: ReturnType<typeof deriveAccess>) => boolean;
};

const NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, ticket: "WEB-33" },
  { href: "/dashboard/jobs", label: "Jobs", icon: Briefcase, ticket: "WEB-33" },
  { href: "/dashboard/quotes", label: "Quotes", icon: FileText, ticket: "WEB-33" },
  {
    href: "/dashboard/invoices",
    label: "Invoices",
    icon: Receipt,
    ticket: "WEB-36",
    show: (a) => a.can("view_financials"),
  },
  {
    href: "/dashboard/certificates",
    label: "Certificates",
    icon: ShieldCheck,
    ticket: "WEB-41",
    show: (a) => a.hasFeature("certificates"),
  },
  { href: "/dashboard/customers", label: "Customers", icon: Contact, ticket: "WEB-33" },
  {
    href: "/dashboard/network",
    label: "Network",
    icon: Share2,
    ticket: "WEB-33",
    show: (a) => a.can("pass_leads"),
  },
  {
    href: "/dashboard/money",
    label: "Money & payouts",
    icon: Wallet,
    ticket: "WEB-36",
    show: (a) => a.can("view_payouts"),
  },
  {
    href: "/dashboard/reporting",
    label: "Reporting",
    icon: BarChart3,
    ticket: "WEB-34",
    show: (a) => a.isAdmin,
  },
  {
    href: "/dashboard/team",
    label: "Team",
    icon: Users,
    ticket: "WEB-35",
    show: (a) => a.isAdmin,
  },
  {
    href: "/dashboard/ai-training",
    label: "AI training",
    icon: Sparkles,
    ticket: "WEB-44",
    show: (a) => a.hasFeature("ai_training") && a.can("train_ai"),
  },
  {
    href: "/dashboard/integrations",
    label: "Integrations",
    icon: Plug,
    ticket: "WEB-43",
    show: (a) => a.can("accounting"),
  },
  {
    href: "/dashboard/developers",
    label: "Developers",
    icon: Code2,
    ticket: "SPT-406",
    show: (a) => a.isAdmin,
  },
];

/** Tabs visible to the given account, in order. */
export function visibleNav(ctx: AuthCtx): NavItem[] {
  const access = deriveAccess(ctx);
  return NAV.filter((item) => (item.show ? item.show(access) : true));
}

/** All tab hrefs (used to gate stub routes from being reached when hidden). */
export const ALL_NAV_HREFS = NAV.map((n) => n.href);
