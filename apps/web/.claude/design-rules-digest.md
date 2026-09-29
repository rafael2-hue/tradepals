# Web design rules — non-negotiable (digest of CLAUDE.md)

Re-read the full principles in CLAUDE.md before any UI work. The essentials:

1. **Palette:** White / Onyx `#0D0D0D` / Blue `#007AFF`. **Blue is money-only.** Non-money primary = onyx; selected/active states = subtle grey, never blue.
2. **Near-square radius everywhere** (~2%, one shared token). NO `rounded-full` / pill / `rounded-xl` / circle shapes — buttons, inputs, cards, chips, badges all use the same tight radius.
3. **One canvas.** Grey gutter + a single white canvas; every page renders inside it. No page renders its own white card on the grey.
4. **Borderless tables** — no row dividers / header underline; separate by hover + spacing.
5. **`bg-ink` pairs with `text-paper`, never `text-white`** (both invert by theme).
6. **Full-page form actions live in the header** action cluster (top-right), not stacked at the bottom of the content. Modals keep footer actions.
7. **Tool sub-pages: content sits directly on the canvas** — no inner white card wrappers (the Tests page is the reference). Exception: the Calculators grid.
8. **Toasts** are the one notification surface — bottom-right, auto-dismiss with a progress line, hover-pause, × to close. Built on `sonner`.
9. **Theme-aware tokens only** — never hardcode a colour / hex.
10. **Type + weight from shared tokens** — never set ad-hoc font sizes per component.
