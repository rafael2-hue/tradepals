# Orderly (working name): invoice-to-pickup order routing, licensed to trade wholesalers

The pivot from TradePals (founder, 18 Oct 2026). The business model is the founder's and
is fixed; build to it, don't drift into a self-serve SMB app:

- **Product:** enterprise B2B software licensed to wholesalers and distributors with branches.
  When a contractor's customer pays an invoice (in any trade CRM / invoicing software), the
  materials on it become a stock order at the contractor's branch of the wholesaler,
  reserved for instant pickup, and the wholesaler's trade account system gets it by API and
  webhook. The pitch is market share: the material spend on every paid quote lands at their
  branch before the contractor shops around.
- **Buyer:** Head of Ecommerce, Head of Digital / Innovation, Chief Commercial Officer or
  Commercial Director at mid-market national and regional trade wholesalers with 5–50+
  branches. Any trade whose customers are contractors who quote and invoice jobs
  (electrical, plumbing & heating, building & timber, roofing, HVAC, kitchens & bathrooms,
  tiles, paint, glazing, landscaping, solar, fire & security). Not food, cleaning or
  beauty suppliers: their customers don't invoice jobs, so there's no paid invoice to
  trigger an order.
- **Pricing (never on the site):** setup and integration £2,500–5,000 upfront; annual
  core licence £6,000–12,000 per wholesaler network; £0.10–0.25 per order routed above the
  baseline. No monthly SMB plans, no "free to try".
- **Sale:** a 15-minute demo whose core is a 2-minute live sequence: paid invoice → order
  triggered → branch order confirmation API response (`/demo`). Then the setup invoice and
  contract.
- **Company SIC codes (the founder's company):** 62012 primary, 63110 secondary. Target
  buyers' SIC: 46740 first, then 46730 and 46690.

This app is separate from TradePals (apps/web, apps/mobile). It lives in `orders/` with its
own package.json and lockfile, deliberately outside the repo's npm workspaces, so nothing
here can change TradePals' installs or builds. Run `npm install` inside `orders/`.

## What's built
- `/` the landing page leads are sent to from cold email. Its structure, the length of each
  block and what each block is for copy gmail.com's landing page (founder's reference,
  18 Oct 2026): hero (5-word headline, one sentence, Book a demo + See it work, product
  picture); the flagship section with an intro paragraph and expandable features
  (`src/components/landing/FeatureTabs.tsx`, one picture each from `visuals.tsx`); trust
  (4 features); winning more (3); the contractors' side (3); two badge buttons; three short
  blurbs; the licence; FAQ with Expand all; a "try it first" box; the close; a sticky button
  bar on phones. Keep that shape when changing it. Plain words (no API talk above the
  blurbs), and every path ends at `/book`. `/book` is "Book a 15-minute demo" with the
  founder's Google Calendar booking page embedded beside it (`BOOKING_URL` in
  `src/lib/brand.ts`, overridable with `NEXT_PUBLIC_BOOKING_URL`). `src/lib/booking.ts` turns
  a Google booking page or Calendly link into its embed and follows a calendar.app.google
  share link to its page; any other link gets a "Pick a time" button instead. `/demo` the
  live demo. `/new` loading a wholesaler's catalogue (onboarding). The header's "Book a
  demo" button is on every page.
- **The API** (`src/app/api/v1/orders/route.ts`): `POST /api/v1/orders` takes a paid
  invoice (account, branch, lines as the contractor wrote them) and returns the branch order
  (`src/lib/orders.ts`): matched lines with the wholesaler's code and trade price, lines for
  the branch to confirm, labour left out, ready-to-collect time from branch hours. Until
  accounts exist, the wholesaler's catalogue and branches travel with the request
  (`wholesaler`); live, an API key will identify the wholesaler and they'll be stored.
- **Matching** (`src/lib/match.ts`): invoice line → product and variant, by code when the
  line has one, else by the name words it covers (rare words weigh more) and the sizes and
  colours it names, with trade shorthand (T&E, TRV, K2, MR, ply…). Anything it isn't sure of
  goes to the branch to check: never guess a line into an order.
- **Demo** (`src/app/demo/Demo.tsx`, data in `src/lib/demo.ts`): a contractor's invoice per
  sample wholesaler (electrical, plumbing & heating, building), each with a labour line and
  an item the wholesaler doesn't list; or an invoice made from a catalogue just imported
  ("Run a paid invoice" on `/new`, handed over in sessionStorage). Shows the steps, and the
  request, response and webhook payload.
- **Import** (`src/app/new/Importer.tsx`): the browser reads the file (CSV/TSV/paste, .xlsx
  via exceljs, PDF via pdf-lib) and splits it into parts under Vercel's ~4.5 MB body cap.
  Each part goes to a server action (`src/app/new/actions.ts`) that asks Claude
  (`src/lib/import/ai.ts`, Claude Opus 5.5, structured outputs, server-side fallbacks) for
  its products; a part whose answer runs out is halved and re-read; then a short pass tidies
  the categories. Without `ANTHROPIC_API_KEY` a tidy spreadsheet still imports from its own
  headings (`src/lib/import/heuristic.ts`); PDFs and pasted prose need the AI.
  `/new?sample=<id>` opens a sample price list (`src/lib/samples.ts`, `public/samples/`);
  samples always import by their headings (instant, no AI credit), so keep each importing
  cleanly that way.
- **Catalogue model** (`src/lib/catalogue.ts`): products with options and variants (code,
  price, unit). `buildCatalogue` merges parts; rows differing only by pack get a Pack choice.

## Next
Accounts and storage (a wholesaler's catalogue, branches, API keys and webhook URL), real
outbound webhooks, a branch board for networks without an integration, the AI matching
lines the rules can't, a forwarded-invoice route (email a paid invoice PDF → order) and
connectors for the trade CRMs contractors use (TradePals first: it already has invoices and
Stripe payments).

## Rules
- Never copy a distributor's catalogue from their website; ask them for their data.
- Design: white / onyx / one blue for primary buttons; minimal (TradePals' rules carry over).
- The import's server actions spend AI credit on a public page: keep the size checks and
  the per-IP brake in `actions.ts` until accounts exist.
- Don't claim what isn't built (an uptime guarantee, CRM connectors, sent webhooks) on the
  site or in the demo.
