# Orderly (working name): catalogue to ordering app, for distributors

The pivot from TradePals (founder, 18 Oct 2026): a distributor drops in the price list they
already have and gets an ordering app for their business customers in minutes. Customers tap
through the catalogue (category → product → size or colour as buttons → quantity → Add)
and the distributor works the orders on a board. The target is any wholesaler or distributor
whose customers reorder by phone, email or WhatsApp (building, food, cleaning, motor parts,
hair and beauty, electrical, plumbing…), so nothing in the app, its copy or the AI's prompt
may assume one trade.

This app is separate from TradePals (apps/web, apps/mobile). It lives in `orders/` with its
own package.json and lockfile, deliberately outside the repo's npm workspaces, so nothing
here can change TradePals' installs or builds. Run `npm install` inside `orders/`.

## What's built
- `/` landing; `/new` the importer. `/new?sample=<id>` opens straight on one of the sample
  price lists in `src/lib/samples.ts` (`public/samples/`): one per trade, each laid out the
  way that trade's lists usually are, for demo links in sales emails. Samples always import
  by their headings (instant, no AI credit, even with the key set), so keep each one
  importing cleanly that way.
- Import (`src/app/new/Importer.tsx`): the browser reads the file (CSV/TSV/paste, .xlsx via
  exceljs, PDF via pdf-lib) and splits it into parts, so no request nears Vercel's ~4.5 MB
  body cap. Each part goes to a server action (`src/app/new/actions.ts`) that asks Claude
  (`src/lib/import/ai.ts`, Claude Opus 5.5, structured outputs, server-side fallbacks) for
  its products. A part whose answer runs out is halved and re-read; a busy API is retried.
  Then a short pass tidies the categories across parts. Without `ANTHROPIC_API_KEY` a tidy
  spreadsheet still imports from its own headings (`src/lib/import/heuristic.ts`); PDFs and
  pasted prose need the AI.
- Catalogue model (`src/lib/catalogue.ts`): products with options and variants (code, price,
  unit). `buildCatalogue` merges parts (a product split across a page break comes back
  together; duplicate variants kept once).
- Customer view (`src/components/CatalogueBrowser.tsx`): the preview on the import page,
  and what the published ordering page will be.

## Next
Publish (database, a link and QR per distributor), branches as first-class (customers pick
their branch; each branch has its own board; orders route to it), the ordering page, the
board with status updates by email. Later: "forward a quote or invoice and we build the
order" (the importer's AI, matched against the catalogue).

## Rules
- Never copy a distributor's catalogue from their website; ask them for their data.
- Design: white / onyx / one blue for primary buttons; minimal (TradePals' rules carry over).
- The import's server actions spend AI credit on a public page: keep the size checks and
  the per-IP brake in `actions.ts` until accounts exist.
