import {
  Inbox,
  Toolbox,
  CraneTower,
  Contact,
  ShieldCheck,
  FileText,
  Receipt,
  Wallet,
  BarChart3,
  Users,
  Sparkles,
  Plug,
  Code2,
  Share2,
  Calendar,
  Truck,
  SlidersHorizontal,
  CreditCard,
  LayoutTemplate,
  Camera,
  GridPlus,
  type LucideIcon,
} from "@/lib/icons";
import { deriveAccess, type AuthCtx } from "@/lib/access";
import { canUseArea, type Area } from "@/lib/packages";

/**
 * Web nav — founder-defined structure (WEB-82; headed sections, 10 Oct 2026):
 *   • primary   → "Day to day": Inbox · Schedule · Capture · Invoice, in the order a
 *                 job happens (Inbox is the landing surface)
 *   • workspace → "Records": Customers · Jobs · Projects
 *   • tools     → More tools, on its own at the end
 *   • settings  → the admin / run-the-business tools, surfaced INSIDE the
 *                 Settings page (reached from the top-left profile menu), not the
 *                 sidebar. TradePals is a workflow tool, not a money tool.
 * `hidden` items stay in NAV only for route gating (requireTabAccess) — they're
 * folded into Tools / record views and never rendered in a list.
 */
export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  ticket: string;
  section: "primary" | "workspace" | "tools" | "settings";
  hidden?: boolean;
  comingSoon?: boolean;
  show?: (a: ReturnType<typeof deriveAccess>) => boolean;
  /** Which part of the app this is, for package gating (lib/packages.ts). */
  area?: Area;
  /** Highlighted on every page under this path, when that's wider than `href`. */
  match?: string;
};

const NAV: NavItem[] = [
  // ── Day to day ───────────────────────────────────────────────────────────
  // In the order a job happens (founder, 10 Oct 2026): the enquiry lands in the Inbox,
  // the visit goes in the Schedule, the work is certified on site with Capture, and
  // then it's invoiced.
  // Home was removed (WEB-465) — Inbox is the landing surface. SPARK moved off the old
  // Home command bar to the sidebar's "Ask SPARK" icon (see AppShell).
  { href: "/dashboard/inbox", area: "inbox", label: "Inbox", icon: Inbox, ticket: "WEB-97", section: "primary" },
  // All staff (WEB-201): an employee sees only their own jobs; an admin sees everyone +
  // a per-engineer filter.
  {
    href: "/dashboard/schedule",
    area: "schedule",
    label: "Schedule",
    icon: Calendar,
    ticket: "WEB-129",
    section: "primary",
  },
  // Capture (Sept 2026) — photos of the board, chart and test sheet → AI fills the
  // certificate → the electrician checks each part, signs and downloads it, on the job.
  // It creates certificates, so it rides the same `use_certificates` capability as
  // Certificates.
  {
    href: "/dashboard/capture",
    area: "capture",
    label: "Capture",
    icon: Camera,
    ticket: "CAPTURE",
    section: "primary",
    show: (a) => a.can("use_certificates"),
  },
  // The invoice tool (founder, 10 Oct 2026: it's where TradePals earns, so it's on the
  // sidebar, not only under More tools). Opens a new invoice; lit on every invoice page.
  // Route gating stays on the hidden /dashboard/invoices entry below.
  {
    href: "/dashboard/invoices/new",
    match: "/dashboard/invoices",
    area: "invoices",
    label: "Invoice",
    icon: Receipt,
    ticket: "WEB-36",
    section: "primary",
    show: (a) => a.can("view_financials"),
  },

  // ── Records ───────────────────────────────────────────────────────────────
  // Who it's for, the job, and the bigger projects jobs roll up into.
  // WEB-413: the full Customers / Jobs / Projects tabs are owner/admin-only. An
  // employee sees only their ASSIGNED work through Schedule (money hidden) and opens
  // a job from there — they never get the whole-account list or the create surface.
  { href: "/dashboard/customers", area: "customers", label: "Customers", icon: Contact, ticket: "WEB-33", section: "workspace", show: (a) => a.isAdmin },
  { href: "/dashboard/jobs", area: "jobs", label: "Jobs", icon: Toolbox, ticket: "WEB-33", section: "workspace", show: (a) => a.isAdmin },
  { href: "/dashboard/projects", area: "projects", label: "Projects", icon: CraneTower, ticket: "WEB-98", section: "workspace", show: (a) => a.isAdmin },
  // Certificates (WEB-379) — off the sidebar since 9 Oct 2026 (founder): Capture is where
  // every certificate starts, photos or not, and each one lives on its job; the full list
  // stays reachable from More tools → Your certificates. Kept here, hidden, because it
  // gates the /certificates/* routes (requireTabAccess) by `use_certificates` (WEB-413).
  {
    href: "/dashboard/certificates",
    area: "certificates",
    label: "Certificates",
    icon: ShieldCheck,
    ticket: "WEB-379",
    section: "workspace",
    hidden: true,
    show: (a) => a.can("use_certificates"),
  },
  // Parts (WEB-486) — order materials by voice → AI list → wholesaler price comparison →
  // cart → tracking. Phase 1 is a FRONT-END PREVIEW only (placeholder data; ordering
  // back-end not built yet). Off the sidebar since 10 Oct 2026 (founder): it's a tool, a
  // "coming soon" tile under More tools. Kept here, hidden, to gate /dashboard/parts.
  {
    href: "/dashboard/parts",
    area: "parts",
    label: "Parts",
    icon: Truck,
    ticket: "WEB-486",
    section: "workspace",
    hidden: true,
    comingSoon: true,
  },
  // Reached via the "+ Use a template" button on Jobs/Projects, not the sidebar (WEB-260).
  { href: "/dashboard/templates", area: "templates", label: "Templates", icon: LayoutTemplate, ticket: "WEB-209", section: "workspace", hidden: true },

  // ── More tools ────────────────────────────────────────────────────────────
  // The tools catalog (WEB-99), last and on its own, with Square's "Channels" mark
  // (founder, 9–10 Oct 2026).
  { href: "/dashboard/tools", area: "tools", label: "More tools", icon: GridPlus, ticket: "WEB-99", section: "tools" },

  // ── Admin / run-the-business tools — live in the Settings page (WEB-82) ─────
  {
    href: "/dashboard/money",
    area: "money",
    label: "Money & payouts",
    icon: Wallet,
    ticket: "WEB-36",
    section: "settings",
    show: (a) => a.can("view_payouts"),
  },
  { href: "/dashboard/reporting", area: "reporting", label: "Reporting", icon: BarChart3, ticket: "WEB-34", section: "settings", show: (a) => a.isAdmin },
  { href: "/dashboard/team", area: "team", label: "Team", icon: Users, ticket: "WEB-35", section: "settings", show: (a) => a.isAdmin },
  {
    href: "/dashboard/ai-training",
    area: "ai",
    label: "AI training",
    icon: Sparkles,
    ticket: "WEB-44",
    section: "settings",
    show: (a) => a.can("train_ai"),
  },
  {
    href: "/dashboard/integrations",
    area: "integrations",
    label: "Integrations",
    icon: Plug,
    ticket: "WEB-43",
    section: "settings",
    show: (a) => a.can("accounting"),
  },
  { href: "/dashboard/developers", area: "developers", label: "Developers", icon: Code2, ticket: "SPT-406", section: "settings", show: (a) => a.isAdmin },
  { href: "/dashboard/network", area: "referrals", label: "Referrals", icon: Share2, ticket: "WEB-33", section: "settings", show: (a) => a.can("pass_leads") },

  // ── Gated routes folded into Tools / records (not rendered) ─────────────────
  // WEB-413: Quotes reveal money (line prices + totals) → gated by `create_quotes`
  // (owner-only for employees by default). Gates /quotes/* via requireTabAccess.
  { href: "/dashboard/quotes", area: "quotes", label: "Quotes", icon: FileText, ticket: "WEB-33", section: "workspace", hidden: true, show: (a) => a.can("create_quotes") },
  {
    href: "/dashboard/invoices",
    area: "invoices",
    label: "Invoices",
    icon: Receipt,
    ticket: "WEB-36",
    section: "workspace",
    hidden: true,
    show: (a) => a.can("view_financials"),
  },
];

/**
 * Every tab the account can reach (used by requireTabAccess gating): the role /
 * capability rules, then the package (a no-op until packages are enforced).
 */
export function visibleNav(ctx: AuthCtx): NavItem[] {
  const access = deriveAccess(ctx);
  return NAV.filter(
    (item) => (item.show ? item.show(access) : true) && (item.area ? canUseArea(ctx.tier, item.area) : true),
  );
}

/** The sidebar's section headings (the phone menu uses them too). */
export const NAV_HEADINGS = { primary: "Day to day", workspace: "Records" } as const;

/** Sidebar — "Day to day" (top). */
export function primaryNav(ctx: AuthCtx): NavItem[] {
  return visibleNav(ctx).filter((i) => i.section === "primary" && !i.hidden);
}

/** Sidebar — "Records". */
export function workspaceNav(ctx: AuthCtx): NavItem[] {
  return visibleNav(ctx).filter((i) => i.section === "workspace" && !i.hidden);
}

/** Sidebar — More tools, on its own at the end. */
export function toolsNav(ctx: AuthCtx): NavItem[] {
  return visibleNav(ctx).filter((i) => i.section === "tools" && !i.hidden);
}

/** Admin / run-the-business tools listed inside the Settings page (WEB-82). */
export function settingsNav(ctx: AuthCtx): NavItem[] {
  return visibleNav(ctx).filter((i) => i.section === "settings" && !i.hidden);
}

/**
 * Settings side-navigation (WEB-174) — grouped, searchable. Mixes the new
 * settings sub-pages (Preferences/Profile/Notifications/Payments/Security, under
 * /dashboard/settings/*) with the existing admin surfaces (Members → Team,
 * Integrations, Money, etc.), gated by the same role/capability access. Profile +
 * Company will split further with the Workspace ticket (WEB-177).
 */
export type SettingsLink = { href: string; label: string; icon: LucideIcon };
export type SettingsGroup = { title: string; items: SettingsLink[] };

export function settingsGroups(ctx: AuthCtx): SettingsGroup[] {
  const a = deriveAccess(ctx);
  const when = (cond: boolean, link: SettingsLink): SettingsLink[] => (cond ? [link] : []);
  const pkg = (area: Area) => canUseArea(ctx.tier, area);
  const groups: SettingsGroup[] = [
    {
      title: "Personal",
      items: [
        { href: "/dashboard/settings/preferences", label: "Preferences", icon: SlidersHorizontal },
        { href: "/dashboard/settings/profile", label: "Profile", icon: Contact },
        // Notifications delisted for launch (WEB-280) — it was a "coming soon" placeholder.
        // WEB-469: the dead /settings/notifications route (which silently aliased to Profile)
        // is now removed too — no notification-preferences backend exists to power real toggles.
        // It returns when the comms epic (WEB-266) wires real per-channel delivery + a prefs store.
      ],
    },
    {
      title: "Company & administration",
      items: [
        ...when(a.isAdmin && pkg("team"), { href: "/dashboard/team", label: "Members", icon: Users }),
        // Pay as you go (3 Oct 2026): the card fee + getting paid by customers.
        { href: "/dashboard/settings/billing", label: "Payments", icon: CreditCard },
        { href: "/dashboard/settings/security", label: "Security", icon: ShieldCheck },
        ...when(a.can("accounting") && pkg("integrations"), { href: "/dashboard/integrations", label: "Integrations", icon: Plug }),
        ...when(a.isAdmin && pkg("developers"), { href: "/dashboard/developers", label: "Developers", icon: Code2 }),
      ],
    },
    {
      title: "Business",
      items: [
        ...when(a.can("train_ai") && pkg("ai"), { href: "/dashboard/ai-training", label: "AI training", icon: Sparkles }),
        ...when(a.can("view_payouts") && pkg("money"), { href: "/dashboard/money", label: "Money & payouts", icon: Wallet }),
        ...when(a.isAdmin && pkg("reporting"), { href: "/dashboard/reporting", label: "Reporting", icon: BarChart3 }),
        ...when(a.can("cert_templates"), { href: "/dashboard/certificates/templates", label: "Certificate templates", icon: LayoutTemplate }),
        ...when(a.can("pass_leads") && pkg("referrals"), { href: "/dashboard/network", label: "Referrals", icon: Share2 }),
      ],
    },
  ];
  return groups.filter((g) => g.items.length > 0);
}

/** All tab hrefs (used to gate stub routes from being reached when hidden). */
export const ALL_NAV_HREFS = NAV.map((n) => n.href);

/** href → nav icon (static, no access needed) — for breadcrumbs etc. */
export const NAV_ICON: Record<string, LucideIcon> = Object.fromEntries(
  NAV.map((n) => [n.href, n.icon]),
);
