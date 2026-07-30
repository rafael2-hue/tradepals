#!/usr/bin/env node
/**
 * Marketing surface verification gate.
 *
 * WHY THIS EXISTS
 * ---------------
 * On 2026-07-30 the nav shipped with every label wrapped to two or three lines
 * ("Win / the / work", "Log / in", "Get / started / free"). Fourteen agents had
 * worked on that surface. `tsc --noEmit` passed, `next build` passed, no route
 * 404'd, the palette was correct, and the page was visibly broken.
 *
 * The reason none of them caught it: not one of them ever RENDERED the page. They
 * all read and wrote text. A text-level check cannot see a wrapped nav, because
 * wrapping is a property of layout, not of source. The check has to run at the
 * same level as the failure.
 *
 * So this gate opens a real browser, at real widths, and measures.
 *
 * USAGE
 *   node scripts/verify-marketing.mjs                  # against localhost:3000
 *   BASE=http://localhost:3100 node scripts/verify-marketing.mjs
 *   SHOTS=1 node scripts/verify-marketing.mjs          # also write screenshots
 *
 * Exit code 0 = every check passed. Non-zero = the specific failures are printed.
 * That non-zero is the whole point: it makes "is it good" a question with an
 * answer, so an agent can loop on it instead of self-assessing.
 */

import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE ?? "http://localhost:3000";
const SHOTS = process.env.SHOTS === "1";
const SHOT_DIR = "/tmp/marketing-shots";

/** Routes that exist today. Add a line when a page ships. */
const ROUTES = ["/", "/pricing", "/training", "/training/funding", "/colleges", "/partners", "/whats-new", "/support"];

/** Widths that matter: large desktop, laptop, small laptop, tablet, phone. */
const WIDTHS = [1440, 1280, 1024, 768, 390];

/** The palette. Rule #2 — three colours, nothing else. */
const ALLOWED_HUES = [
  "#ffffff", "#f6f7f9", "#f1f2f4", "#e8eaee", // white / neutral greys
  "#0d0d0d", "#2a2c31", "#57606b", "#8b929c", "#9aa0a8", // onyx ramp
  "#007aff", // money blue
];

const failures = [];
const fail = (msg) => failures.push(msg);

/* ── Checks that run in the page ──────────────────────────────────────────── */

/**
 * The nav must be ONE line. We detect wrapping by comparing each nav item's
 * rendered height against its own line-height: a wrapped item is >1.6x its
 * line box. This catches the exact bug above, and it cannot be faked by a
 * source-level grep.
 */
const NAV_WRAP_CHECK = `(() => {
  const header = document.querySelector('header');
  if (!header) return { error: 'no <header> found' };
  const items = [...header.querySelectorAll('a, button')].filter(el => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && el.innerText.trim().length > 0;
  });
  const wrapped = [];
  for (const el of items) {
    const cs = getComputedStyle(el);
    const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4;
    const pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    const inner = el.getBoundingClientRect().height - pad;
    if (inner > lh * 1.6) {
      wrapped.push({ text: el.innerText.trim().replace(/\\s+/g, ' ').slice(0, 40), inner: Math.round(inner), lineHeight: Math.round(lh) });
    }
  }
  return { wrapped, count: items.length };
})()`;

/** The page must never scroll sideways. */
const OVERFLOW_CHECK = `(() => ({
  docWidth: document.documentElement.scrollWidth,
  viewport: window.innerWidth,
  offenders: [...document.querySelectorAll('body *')]
    .filter(el => el.getBoundingClientRect().right > window.innerWidth + 2)
    .slice(0, 5)
    .map(el => el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ').slice(0,2).join('.') : ''))
}))()`;

/** Every colour actually painted, so a stray hue can't hide in a component. */
const PALETTE_CHECK = `(() => {
  // A fully transparent colour computes to rgba(0,0,0,0). That is nothing being
  // painted, NOT black — returning '#000000' for it produced a false positive on
  // every page. Filter on alpha, per property.
  const norm = (c) => {
    const m = c.match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?/);
    if (!m) return null;
    if (m[4] !== undefined && parseFloat(m[4]) === 0) return null;
    return '#' + [1,2,3].map(i => (+m[i]).toString(16).padStart(2,'0')).join('');
  };
  const seen = new Map();
  for (const el of document.querySelectorAll('body *')) {
    // Skip the Next.js dev overlay — it is not our surface and paints its own greys.
    if (el.closest('nextjs-portal, [data-nextjs-toast], #__next-build-watcher')) continue;
    const cs = getComputedStyle(el);
    for (const prop of ['backgroundColor','color','borderTopColor']) {
      const hex = norm(cs[prop]);
      if (!hex) continue;
      if (!seen.has(hex)) seen.set(hex, el.tagName.toLowerCase());
    }
  }
  return [...seen.entries()].map(([hex, tag]) => ({ hex, tag }));
})()`;

/** No link may point at a route we know is unbuilt. */
const LINK_CHECK = `[...document.querySelectorAll('a[href^="/"]')].map(a => a.getAttribute('href'))`;

/* ── Runner ───────────────────────────────────────────────────────────────── */

const browser = await chromium.launch();
if (SHOTS) mkdirSync(SHOT_DIR, { recursive: true });

const internalLinks = new Set();

for (const route of ROUTES) {
  for (const width of WIDTHS) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    const label = `${route} @ ${width}px`;
    let res;
    try {
      res = await page.goto(BASE + route, { waitUntil: "networkidle", timeout: 30_000 });
    } catch (e) {
      fail(`${label} — did not load: ${e.message}`);
      await page.close();
      continue;
    }
    if (!res || res.status() !== 200) {
      fail(`${label} — HTTP ${res ? res.status() : "no response"}`);
      await page.close();
      continue;
    }

    // The chrome can be missing simply because `next dev` was still compiling this
    // route — it surfaced as a "no <header>" failure on a different random route
    // every run. Reload once before believing it. A genuinely absent header fails
    // both attempts, so this removes dev-server noise without hiding a real defect.
    let hasHeader = await page.$("header");
    if (!hasHeader) {
      await page.reload({ waitUntil: "networkidle", timeout: 30_000 }).catch(() => {});
      await page.waitForSelector("header", { state: "attached", timeout: 15_000 }).catch(() => {});
      hasHeader = await page.$("header");
    }

    // 1 · nav wrapping
    const nav = await page.evaluate(NAV_WRAP_CHECK);
    if (nav.error) fail(`${label} — ${nav.error}`);
    else if (nav.wrapped.length) {
      for (const w of nav.wrapped) {
        fail(`${label} — nav item wraps: "${w.text}" is ${w.inner}px tall, line-height ${w.lineHeight}px. Add whitespace-nowrap + shrink-0, or remove items from the bar.`);
      }
    }

    // 2 · horizontal overflow
    const of = await page.evaluate(OVERFLOW_CHECK);
    if (of.docWidth > of.viewport + 2) {
      fail(`${label} — page scrolls sideways (${of.docWidth}px in a ${of.viewport}px viewport). Offenders: ${of.offenders.join(", ") || "unknown"}`);
    }

    // 3 · palette, once per route at the widest width
    if (width === WIDTHS[0]) {
      const painted = await page.evaluate(PALETTE_CHECK);
      for (const { hex, tag } of painted) {
        if (!ALLOWED_HUES.includes(hex.toLowerCase())) {
          fail(`${label} — colour ${hex} painted on <${tag}>, outside white/onyx/blue (design rule #2)`);
        }
      }
      for (const href of await page.evaluate(LINK_CHECK)) internalLinks.add(href);
    }

    if (SHOTS) {
      await page.screenshot({ path: `${SHOT_DIR}/${route.replace(/\//g, "_") || "_home"}-${width}.png`, fullPage: false });
    }
    await page.close();
  }
}

// 4 · no link may 404
for (const href of internalLinks) {
  const clean = href.split("#")[0];
  if (!clean || clean.startsWith("//")) continue;
  const page = await browser.newPage();
  try {
    const r = await page.goto(BASE + clean, { waitUntil: "domcontentloaded", timeout: 60_000 });
    if (r && r.status() >= 400) fail(`link ${href} → HTTP ${r.status()}`);
  } catch (e) {
    fail(`link ${href} → ${e.message}`);
  }
  await page.close();
}

await browser.close();

/* ── Report ───────────────────────────────────────────────────────────────── */

if (failures.length) {
  console.error(`\n✗ ${failures.length} failure${failures.length === 1 ? "" : "s"}:\n`);
  for (const f of failures) console.error("  • " + f);
  console.error("");
  process.exit(1);
}
console.log(`\n✓ marketing surface clean — ${ROUTES.length} routes × ${WIDTHS.length} widths, ${internalLinks.size} links resolved\n`);
