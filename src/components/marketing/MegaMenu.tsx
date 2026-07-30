"use client";

import { useState } from "react";
import Link from "next/link";
import * as Popover from "@radix-ui/react-popover";
import { ChevronDown, List, X } from "@/lib/icons";
import { cn } from "@/lib/cn";
import {
  CTA,
  DEMO_LINK,
  NAV_GROUPS,
  SOLUTION_GROUPS,
  RESOURCE_LINKS,
  TOP_LINKS,
  resolveGroups,
  resolveLinks,
  type MarketingLink,
  type NavGroup,
} from "@/components/marketing/nav-data";

/**
 * The outcome mega-menu (docs/marketing-site-v2.md §7 row 1).
 *
 * Built on **@radix-ui/react-popover** per CLAUDE.md rule #10 — never hand-rolled.
 * Radix gives Escape + outside-click dismissal, collision handling, focus
 * management and focus return for free. Exclusivity is enforced by one piece of
 * state: a single `open` key for the whole bar, so opening any panel closes the
 * one before it. Every link inside a panel is wrapped in `Popover.Close`, so a
 * panel also closes on select.
 *
 * Two entry points because the bar puts them in two places: `MegaMenu` (the
 * desktop link bar, left of centre) and `MobileMenu` (the one panel, right).
 * Only one is ever visible, so they hold their open state separately. Groups and
 * links come from `nav-data.ts`, which resolves unbuilt routes — nothing in here
 * can 404.
 */
export default function MegaMenu() {
  const [open, setOpen] = useState<string | null>(null);
  const groups = resolveGroups(NAV_GROUPS);
  const solutions = resolveGroups(SOLUTION_GROUPS);
  const topLinks = resolveLinks(TOP_LINKS);
  const resources = resolveLinks(RESOURCE_LINKS);

  return (
    <nav aria-label="Main" className="flex items-center gap-0.5">
      {/* ONE trigger holding all four outcome groups as columns — NOT four separate
          triggers. Four top-level triggers plus Pricing/Resources/Live demo/Contact
          us/Log in/Get started/the view toggle needs ~1350px inside a 1152px
          container, so every label wrapped to two or three lines. Keep the outcome
          grouping (it is the information architecture); just don't spend seven
          top-level slots on it. Mirrors the Tradehand reference's single trigger. */}
      <ProductPopover
        groups={groups}
        open={open === "product"}
        onOpenChange={(o) => setOpen(o ? "product" : null)}
      />

      {/* Solutions — WHO it's for. Bare links, no blurbs: the audience name is the
          description, and blurbs here would double the panel height for no gain. */}
      {solutions.length > 0 ? (
        <SolutionsPopover
          groups={solutions}
          open={open === "solutions"}
          onOpenChange={(o) => setOpen(o ? "solutions" : null)}
        />
      ) : null}

      {topLinks.map((l) => (
        <TopLink key={l.href} href={l.href}>
          {l.label}
        </TopLink>
      ))}

      {resources.length > 0 ? (
        <ListPopover
          label="Resources"
          links={resources}
          open={open === "resources"}
          onOpenChange={(o) => setOpen(o ? "resources" : null)}
        />
      ) : null}

      {/* The live demo is the strongest asset on the site, so it sits in the bar. */}
      <TopLink href={DEMO_LINK.href} className="gap-2 font-medium text-ink">
        <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-ink" />
        {DEMO_LINK.label}
      </TopLink>
    </nav>
  );
}

/** The small-screen menu: the same data, one scrollable panel, same primitive. */
export function MobileMenu() {
  const [open, setOpen] = useState(false);
  const groups = resolveGroups(NAV_GROUPS);
  const more = resolveLinks([DEMO_LINK, ...TOP_LINKS, ...RESOURCE_LINKS]);

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label={open ? "Close menu" : "Open menu"}
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-paper text-ink"
        >
          {open ? <X className="h-4 w-4" /> : <List className="h-4 w-4" />}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={10}
          collisionPadding={12}
          className="z-[60] max-h-[80vh] w-[min(94vw,22rem)] overflow-y-auto rounded-2xl border border-line bg-paper p-5 shadow-lift"
        >
          <div className="space-y-6">
            {groups.map((g) => (
              <div key={g.key}>
                <p className="text-[12.5px] font-medium text-faint">{g.title}</p>
                <ul className="mt-2 space-y-0.5">
                  {g.links.map((l) => (
                    <li key={l.href + l.label}>
                      <PanelLink link={l} compact />
                    </li>
                  ))}
                </ul>
              </div>
            ))}

            <div>
              <p className="text-[12.5px] font-medium text-faint">More</p>
              <ul className="mt-2 space-y-0.5">
                {more.map((l) => (
                  <li key={l.href + l.label}>
                    <PanelLink link={l} compact />
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2 border-t border-line pt-4">
              <Popover.Close asChild>
                <Link
                  href={CTA.signup.href}
                  className="flex h-10 items-center justify-center rounded-xl bg-ink text-[14px] font-semibold text-paper"
                >
                  {CTA.signup.label}
                </Link>
              </Popover.Close>
              <Popover.Close asChild>
                <Link
                  href={CTA.login.href}
                  className="flex h-10 items-center justify-center rounded-xl border border-line bg-paper text-[14px] font-medium text-ink"
                >
                  {CTA.login.label}
                </Link>
              </Popover.Close>
            </div>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** Solutions: audience columns, bare links. Deliberately does NOT render `blurb`. */
function SolutionsPopover({
  groups,
  open,
  onOpenChange,
}: {
  groups: NavGroup[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger asChild>
        <button type="button" className={triggerCls(open)}>
          Solutions
          <ChevronDown
            className={cn("h-3 w-3 transition-transform", open && "rotate-180")}
            aria-hidden
          />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={10}
          collisionPadding={16}
          className="z-[60] w-[min(94vw,52rem)] rounded-2xl border border-line bg-paper p-6 shadow-lift"
        >
          <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
            {groups.map((g) => (
              <div key={g.key} className="min-w-0">
                <p className="text-[12.5px] font-medium text-faint">{g.title}</p>
                <ul className="mt-2.5 space-y-1.5">
                  {g.links.map((l) => (
                    <li key={l.href + l.label}>
                      <Popover.Close asChild>
                        <Link
                          href={l.href}
                          className="block whitespace-nowrap py-0.5 text-[13.5px] font-medium text-muted transition-colors hover:text-ink"
                        >
                          {l.label}
                        </Link>
                      </Popover.Close>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** All four outcome groups behind ONE "Product" trigger, as columns in a single
 *  wide panel. This is what keeps the top bar to one line — see the note in the
 *  nav above. The outcome grouping survives; it just lives inside the panel. */
function ProductPopover({
  groups,
  open,
  onOpenChange,
}: {
  groups: NavGroup[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger asChild>
        <button type="button" className={triggerCls(open)}>
          Product
          <ChevronDown
            className={cn("h-3 w-3 transition-transform", open && "rotate-180")}
            aria-hidden
          />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={10}
          collisionPadding={16}
          className="z-[60] w-[min(94vw,60rem)] rounded-2xl border border-line bg-paper p-6 shadow-lift"
        >
          <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
            {groups.map((g) => (
              <div key={g.key} className="min-w-0">
                <p className="text-[12.5px] font-medium text-faint">{g.title}</p>
                <ul className="mt-2 space-y-0.5">
                  {g.links.map((l) => (
                    <li key={l.href + l.label}>
                      <PanelLink link={l} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** One outcome group: trigger + its panel. Retained for the mobile menu. */
function GroupPopover({
  group,
  open,
  onOpenChange,
}: {
  group: NavGroup;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger asChild>
        <button type="button" className={triggerCls(open)}>
          {group.title}
          <ChevronDown
            className={cn("h-3 w-3 transition-transform", open && "rotate-180")}
            aria-hidden
          />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={10}
          collisionPadding={16}
          className="z-[60] w-[min(94vw,26rem)] rounded-2xl border border-line bg-paper p-5 shadow-lift"
        >
          <p className="text-[13px] leading-relaxed text-muted">{group.summary}</p>
          <ul className="mt-4 space-y-0.5">
            {group.links.map((l) => (
              <li key={l.href + l.label}>
                <PanelLink link={l} />
              </li>
            ))}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** A flat list popover (Resources) — same primitive, no group summary. */
function ListPopover({
  label,
  links,
  open,
  onOpenChange,
}: {
  label: string;
  links: MarketingLink[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger asChild>
        <button type="button" className={triggerCls(open)}>
          {label}
          <ChevronDown
            className={cn("h-3 w-3 transition-transform", open && "rotate-180")}
            aria-hidden
          />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={10}
          collisionPadding={16}
          className="z-[60] w-[min(94vw,21rem)] rounded-2xl border border-line bg-paper p-3 shadow-lift"
        >
          <ul className="space-y-0.5">
            {links.map((l) => (
              <li key={l.href + l.label}>
                <PanelLink link={l} />
              </li>
            ))}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** A link inside a panel. `Popover.Close` = closes on select (rule #10). */
function PanelLink({ link, compact = false }: { link: MarketingLink; compact?: boolean }) {
  return (
    <Popover.Close asChild>
      <Link
        href={link.href}
        className={cn(
          "block rounded-xl px-3 transition-colors hover:bg-canvas",
          compact ? "py-2" : "py-2.5",
        )}
      >
        <span className="flex items-center gap-2">
          <span className="text-[14px] font-medium text-ink">{link.label}</span>
          {link.tag ? (
            <span className="rounded-md bg-canvas px-1.5 py-0.5 text-[11px] font-medium text-faint">
              {link.tag}
            </span>
          ) : null}
        </span>
        {link.blurb && !compact ? (
          <span className="mt-0.5 block text-[13px] leading-relaxed text-muted">{link.blurb}</span>
        ) : null}
      </Link>
    </Popover.Close>
  );
}

/* `whitespace-nowrap` + `shrink-0` are LOAD-BEARING, do not remove. Without them a
   flex child is allowed to shrink below its text width and every label wraps to
   two or three lines ("Win / the / work"). Type size is 13px per CLAUDE.md rule #5
   (nav items ~13px medium), not 14. */
const triggerCls = (open: boolean) =>
  cn(
    "flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl px-2.5 py-2 text-[13px] font-medium transition-colors",
    open ? "bg-paper text-ink" : "text-muted hover:text-ink",
  );

function TopLink({
  href,
  children,
  className,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        // whitespace-nowrap + shrink-0: see the note on triggerCls. Never remove.
        "flex shrink-0 items-center whitespace-nowrap rounded-xl px-2.5 py-2 text-[13px] font-medium text-muted transition-colors hover:text-ink",
        className,
      )}
    >
      {children}
    </Link>
  );
}
