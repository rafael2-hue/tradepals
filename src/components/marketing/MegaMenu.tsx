"use client";

import { useState } from "react";
import Link from "next/link";
import * as Popover from "@radix-ui/react-popover";
import * as Nav from "@radix-ui/react-navigation-menu";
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
 * The desktop mega-menu, on **@radix-ui/react-navigation-menu**.
 *
 * It was built on Popover first, and hover-to-open could not be made reliable there:
 * Popover's dismiss layer treats a move onto a sibling trigger as an "outside"
 * interaction and closes the open panel in the same tick the next one opens, so a
 * quick sweep between triggers left nothing open. Three hand-rolled timer designs
 * failed on that. NavigationMenu is built for a menubar — hover-first, one open item
 * at a time, switching between triggers handled internally, keyboard and focus
 * included — so none of that has to be refereed by hand.
 *
 * `delayDuration` is the pause before a hover opens a panel; `skipDelayDuration` is
 * the window after leaving during which the NEXT trigger opens instantly, which is
 * what makes sweeping across the bar feel continuous rather than stuttery.
 *
 * One shared `Viewport` holds whichever panel is open, so moving between menus
 * animates one container instead of tearing down and rebuilding. It is positioned
 * against the page shell (same max-width and padding as `SECTION_SHELL`) rather than
 * against its trigger, so every panel lines up on the same edges.
 *
 * MobileMenu below stays on Popover: it is a tap target, not a hover surface.
 */
export default function MegaMenu() {
  const groups = resolveGroups(NAV_GROUPS);
  const solutions = resolveGroups(SOLUTION_GROUPS);
  const topLinks = resolveLinks(TOP_LINKS);
  const resources = resolveLinks(RESOURCE_LINKS);

  return (
    <Nav.Root delayDuration={80} skipDelayDuration={400} className="relative">
      <Nav.List className="flex items-center gap-0.5">
        <MenuItem label="Product">
          <ColumnPanel groups={groups} withBlurb />
        </MenuItem>

        {solutions.length > 0 ? (
          <MenuItem label="Solutions">
            <ColumnPanel groups={solutions} />
          </MenuItem>
        ) : null}

        {topLinks.map((l) => (
          <Nav.Item key={l.href}>
            <Nav.Link asChild>
              <Link href={l.href} className={linkCls}>
                {l.label}
              </Link>
            </Nav.Link>
          </Nav.Item>
        ))}

        {resources.length > 0 ? (
          <MenuItem label="Resources" narrow>
            <ul className="w-[min(94vw,22rem)] p-3">
              {resources.map((l) => (
                <li key={l.href + l.label}>
                  <PanelLink link={l} compact />
                </li>
              ))}
            </ul>
          </MenuItem>
        ) : null}

        {/* The live demo is the strongest asset on the site, so it sits in the bar. */}
        <Nav.Item>
          <Nav.Link asChild>
            <Link href={DEMO_LINK.href} className={cn(linkCls, "gap-2 font-medium text-ink")}>
              <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-ink" />
              {DEMO_LINK.label}
            </Link>
          </Nav.Link>
        </Nav.Item>
      </Nav.List>

      {/* The panel. Fixed under the sticky 64px header and sized to the page shell, so
          every menu opens on the same left and right edges regardless of where its
          trigger sits. Radix animates the height between panels via the viewport vars. */}
      <div className="fixed left-0 right-0 top-[64px] z-[60] hidden justify-center px-6 data-[state=open]:flex sm:px-10 lg:flex">
        <Nav.Viewport
          className={cn(
            "w-full max-w-6xl origin-top overflow-hidden rounded-b-2xl border border-t-0 border-line bg-paper shadow-lift",
            "h-[var(--radix-navigation-menu-viewport-height)] transition-[height] duration-200",
            "data-[state=closed]:hidden",
          )}
        />
      </div>
    </Nav.Root>
  );
}

/** One hover-opening menu: trigger + its panel content. */
function MenuItem({
  label,
  children,
  narrow = false,
}: {
  label: string;
  children: React.ReactNode;
  narrow?: boolean;
}) {
  return (
    <Nav.Item>
      <Nav.Trigger className={cn(linkCls, "group data-[state=open]:bg-paper data-[state=open]:text-ink")}>
        {label}
        <ChevronDown
          className="ml-1 h-3 w-3 transition-transform group-data-[state=open]:rotate-180"
          aria-hidden
        />
      </Nav.Trigger>
      <Nav.Content className={cn("w-full", narrow && "w-auto")}>{children}</Nav.Content>
    </Nav.Item>
  );
}

/** The column grid shared by Product and Solutions. */
function ColumnPanel({ groups, withBlurb = false }: { groups: NavGroup[]; withBlurb?: boolean }) {
  return (
    <div className="grid divide-line sm:grid-cols-2 sm:divide-x lg:grid-cols-4">
      {groups.map((g, i) => (
        <div
          key={g.key}
          className={cn("min-w-0 px-7 py-8", !withBlurb && i === groups.length - 1 && "bg-canvas")}
        >
          <p className="text-[13px] font-medium text-ink">{g.title}</p>
          <div className="mt-3 border-t border-line pt-4">
            <ul className={withBlurb ? "space-y-4" : "space-y-0.5"}>
              {g.links.map((l) => (
                <li key={l.href + l.label}>
                  {withBlurb ? (
                    <PanelLink link={l} />
                  ) : (
                    <Nav.Link asChild>
                      <Link
                        href={l.href}
                        className="-mx-3 block rounded-lg px-3 py-2 text-[14px] font-medium text-muted transition-colors hover:bg-ink/5 hover:text-ink"
                      >
                        {l.label}
                      </Link>
                    </Nav.Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
      ))}
    </div>
  );
}

/* `whitespace-nowrap` + `shrink-0` are LOAD-BEARING. Without them a flex child may
   shrink below its text width and every label wraps ("Win / the / work"). 13px per
   CLAUDE.md rule #5. */
const linkCls =
  "flex shrink-0 items-center whitespace-nowrap rounded-xl px-2.5 py-2 text-[13px] font-medium text-muted transition-colors hover:text-ink";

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
                      <Popover.Close asChild><span><PanelLink link={l} compact /></span></Popover.Close>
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
                    <Popover.Close asChild><span><PanelLink link={l} compact /></span></Popover.Close>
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


/* ────────────────────────────────────────────────────────────────────────────
   Panel primitives — the Stripe-style mega panel.

   The old panel was a narrow floating card with a gap under the header, which
   forced two-line labels and read as cramped. Four things fix that, and all four
   are visible in the reference:
     1. the panel spans the NAV CONTAINER, not the trigger. `useContainerOffset`
        measures the gap between the trigger and the header's container edge at
        open time and feeds it to Radix as `alignOffset`, so both panels line up
        on the same left edge regardless of where their trigger sits;
     2. it sits FLUSH under the header (sideOffset 1) and rounds only at the
        bottom, so it reads as an extension of the bar rather than a card;
     3. the page behind is dimmed and blurred, which is what makes a large panel
        feel deliberate instead of overwhelming;
     4. columns are separated by a hairline and the last column is tinted, so a
        wide panel still parses as columns.
   ──────────────────────────────────────────────────────────────────────────── */


/**
 * Hover-to-open for the desktop panels, layered on top of Radix rather than
 * replacing it — click, Escape, outside-click and focus management all still come
 * from Popover.
 *
 * Three things this has to get right:
 *  • **Mouse only.** A touch "hover" fires on tap and would open a panel the user
 *    is trying to scroll past, so we check pointerType.
 *  • **A close delay.** Moving the cursor from the trigger down into the panel
 *    crosses a gap; closing instantly makes the menu impossible to use. 140ms is
 *    long enough to cross and short enough not to feel sticky.
 *  • **Entering the panel cancels the close**, so the timer never fires once the
 *    pointer has arrived.
 */
/** A link inside a panel. `Popover.Close` = closes on select (rule #10). */
function PanelLink({ link, compact = false }: { link: MarketingLink; compact?: boolean }) {
  return (
    <>
      <Link
        href={link.href}
        className={cn(
          "group block rounded-lg transition-colors",
          compact ? "px-3 py-2 hover:bg-ink/5" : "-mx-3 px-3 py-2 hover:bg-ink/5",
        )}
      >
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-[14px] font-medium text-ink">
            {link.label}
          </span>
          {link.tag ? (
            <span className="rounded-md bg-canvas px-1.5 py-0.5 text-[11px] font-medium text-faint">
              {link.tag}
            </span>
          ) : null}
        </span>
        {link.blurb && !compact ? (
          <span className="mt-1 block text-[13px] leading-relaxed text-faint">{link.blurb}</span>
        ) : null}
      </Link>
    </>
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
