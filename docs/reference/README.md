# Reference standards — source of truth for the cert & calculator tools

⚠️ **The PDFs in this folder are copyrighted (BSI / IET / HM Gov) and are gitignored — never commit or push them.** They are local-only working references. Build **calculators from the formulae + user-entered values** (formulae aren't copyrightable); do **not** embed the copyrighted tables wholesale — implement the method and let the user input the tabulated figure, or licence the data.

| File | What it is | Backs |
| --- | --- | --- |
| `bs7671-model-forms-a4.pdf` | BS 7671:2018+A4:2026 model forms (EIC · MEIWC · EICR · Schedule of Inspection · Schedule of Circuit Details · Schedule of Test Results) | **Cert templates** — WEB-298, and the EIC/EICR/Minor Works fields; the exact Test schedule rows (WEB-309) |
| `bs7671-2018-a2-regs.pdf` | BS 7671:2018+A2:2022 — the Wiring Regulations | **Calculators** source-of-truth: Appendix 4 cable ratings, correction factors, adiabatic *k*, max Zs (WEB-310) |
| `on-site-guide-18th-a2.pdf` | IET On-Site Guide (18th, A2) | **Calculators** practical tables: cable capacity, Ca/Cg/Ci, mV/A/m, max Zs, R1+R2, conduit/trunking fill, diversity (WEB-310) |
| `guidance-note-3-inspection-testing-2022.pdf` | IET Guidance Note 3 (2022) | **Test tool + EICR**: test sequence, limits, C1/C2/C3/FI coding (WEB-309, WEB-298) |
| `bs5266-1-emergency-lighting.pdf` | BS 5266-1:2016 | **Emergency lighting** cert (WEB-298) |
| `bs5839-6-domestic-fire-alarm.pdf` | BS 5839-6 guide (dwellings) | **Fire alarm** cert — domestic (WEB-298) |
| `bs5839-1-commercial-fire-alarm-summary.pdf` | BS 5839-1 summary (P/L/M categories) | **Fire alarm** cert — commercial categories (WEB-298) |
| `iet-cop-ev-charging.pdf` | IET CoP for EV Charging Equipment | **EV charger** cert (WEB-298) — *note: 2012 ed; verify against current rules for smart charging / open-PEN* |
| `iet-cop-pat-inservice-testing.pdf` | IET CoP for In-service Inspection & Testing | **PAT** tool (WEB-298) |
| `approved-document-part-p.pdf` | Building Regs Approved Document Part P (2013, England) | **Notification** flow (WEB-298) |
| `scaddan-electrical-installation-work.pdf` | Scaddan, *Electrical Installation Work* | Conceptual foundation (not a compliance source) |
