"use client";

import { useEffect, useRef, useState } from "react";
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
          hoverKey="resources"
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
/* ── Hover-to-open: attempted 2026-07-31, reverted ──────────────────────────────
 *
 * The founder asked for hover-open. Three designs were tried and none was reliable:
 *   1. per-trigger onPointerEnter/onPointerLeave with one shared close timer;
 *   2. the same, with separate open/close timers and a close guarded on the current key;
 *   3. delegation on the <nav> via onPointerOver, then onPointerMove.
 *
 * Symptom in every version: a QUICK sweep from one trigger to the next left nothing
 * open. Verified by screenshot, not by DOM assertions — several automated checks
 * reported success while the page showed no panel, because the same link labels exist
 * in the footer and a stale/closing panel still answers [role="dialog"].
 *
 * The unresolved interaction: the panel is portalled but still inside the React tree,
 * so pointer events inside it bubble to the nav's handler; and Radix fires
 * onOpenChange(false) on the outgoing panel in the same tick that the incoming one
 * opens, against a single shared open key.
 *
 * If you pick this up: prove it with a screenshot after a swept mouse path
 * (page.mouse.move(x, y, { steps: 8 })), not with locator assertions. And consider
 * Radix NavigationMenu, which is hover-first by design, instead of Popover.
 * ──────────────────────────────────────────────────────────────────────────────── */

/** Distance from the trigger's left edge to the nav container's left edge. */
function useContainerOffset(open: boolean) {
  const ref = useRef<HTMLButtonElement>(null);
  const [offset, setOffset] = useState(0);
  useEffect(() => {
    if (!open || !ref.current) return;
    const shell = ref.current.closest("header")?.firstElementChild;
    if (!shell) return;
    setOffset(shell.getBoundingClientRect().left - ref.current.getBoundingClientRect().left);
  }, [open]);
  return { ref, offset };
}

/** The dim + blur behind an open panel. Pointer-events off: Radix already closes
 *  on outside click, and swallowing the click would need two clicks to dismiss. */
function PanelBackdrop() {
  return (
    <div
      aria-hidden
      className="fixed inset-0 z-[40] bg-ink/20 backdrop-blur-[3px] motion-safe:animate-[fadeIn_140ms_ease-out] supports-[backdrop-filter:blur(0px)]:bg-ink/10"
      style={{ pointerEvents: "none" }}
    />
  );
}

const PANEL_CLS =
  "z-[60] w-[min(96vw,72rem)] overflow-hidden rounded-b-2xl border border-t-0 border-line bg-paper shadow-lift";

/** One column: heading, a rule under it, then the links. */
function PanelColumn({
  title,
  children,
  tinted = false,
}: {
  title: string;
  children: React.ReactNode;
  tinted?: boolean;
}) {
  return (
    <div className={cn("min-w-0 px-7 py-8", tinted && "bg-canvas")}>
      <p className="text-[13px] font-medium text-ink">{title}</p>
      <div className="mt-3 border-t border-line pt-4">{children}</div>
    </div>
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
  const { ref, offset } = useContainerOffset(open);

  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger asChild>
        <button type="button" ref={ref} data-menu="solutions" className={triggerCls(open)}>
          Solutions
          <ChevronDown
            className={cn("h-3 w-3 transition-transform", open && "rotate-180")}
            aria-hidden
          />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <>
          <PanelBackdrop />
          <Popover.Content
            align="start"
            alignOffset={offset}
            sideOffset={1}
            collisionPadding={12}
            className={PANEL_CLS}
          >
            <div className="grid divide-line sm:grid-cols-2 sm:divide-x lg:grid-cols-4">
              {groups.map((g, i) => (
                <PanelColumn key={g.key} title={g.title} tinted={i === groups.length - 1}>
                  <ul className="space-y-0.5">
                    {g.links.map((l) => (
                      <li key={l.href + l.label}>
                        <Popover.Close asChild>
                          <Link
                            href={l.href}
                            className="-mx-3 block rounded-lg px-3 py-2 text-[14px] font-medium text-muted transition-colors hover:bg-ink/5 hover:text-ink"
                          >
                            {l.label}
                          </Link>
                        </Popover.Close>
                      </li>
                    ))}
                  </ul>
                </PanelColumn>
              ))}
            </div>
          </Popover.Content>
        </>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** All four outcome groups as columns behind ONE "Product" trigger. */
function ProductPopover({
  groups,
  open,
  onOpenChange,
}: {
  groups: NavGroup[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { ref, offset } = useContainerOffset(open);

  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger asChild>
        <button type="button" ref={ref} data-menu="product" className={triggerCls(open)}>
          Product
          <ChevronDown
            className={cn("h-3 w-3 transition-transform", open && "rotate-180")}
            aria-hidden
          />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <>
          <PanelBackdrop />
          <Popover.Content
            align="start"
            alignOffset={offset}
            sideOffset={1}
            collisionPadding={12}
            className={PANEL_CLS}
          >
            <div className="grid divide-line sm:grid-cols-2 sm:divide-x lg:grid-cols-4">
              {groups.map((g) => (
                <PanelColumn key={g.key} title={g.title}>
                  <ul className="space-y-4">
                    {g.links.map((l) => (
                      <li key={l.href + l.label}>
                        <PanelLink link={l} />
                      </li>
                    ))}
                  </ul>
                </PanelColumn>
              ))}
            </div>
          </Popover.Content>
        </>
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
  hoverKey,
}: {
  label: string;
  links: MarketingLink[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  hoverKey: string;
}) {
  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger asChild>
        <button type="button" data-menu={hoverKey} className={triggerCls(open)}>
          {label}
          <ChevronDown
            className={cn("h-3 w-3 transition-transform", open && "rotate-180")}
            aria-hidden
          />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <>
        <PanelBackdrop />
        <Popover.Content
          align="start"
          alignOffset={-12}
          sideOffset={1}
          collisionPadding={12}
          className="z-[60] w-[min(94vw,20rem)] overflow-hidden rounded-b-2xl border border-t-0 border-line bg-paper p-3 shadow-lift"
        >
          <ul className="space-y-0.5">
            {links.map((l) => (
              <li key={l.href + l.label}>
                <PanelLink link={l} />
              </li>
            ))}
          </ul>
        </Popover.Content>
        </>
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
