# /certificates — copy spec
Status: draft, authored by the marketing-site-v2 copy workflow, 2026-07-30. Adversarially fact-checked and corrected 2026-07-30 (see "Claims removed in fact-check" at the end).
Purpose: convince a UK electrical contractor that certifying inside TradePals is faster and safer than a standalone form library or a paper pad, that the AI drafts rather than decides, and that it costs nothing.
Primary CTA: Get started free -> https://app.tradepals.co/signup (`APP_SIGNUP_URL`, src/lib/links.ts:24)
Secondary CTA: Try the live demo -> /demo/tools (src/app/demo/tools/page.tsx)

## Metadata
title: Electrical certificates | TradePals
description: EICR, EIC, PAT, fire alarm, emergency lighting, EV, solar and storage certificates. Speak it or photograph the board, then review and sign. Free to use.

Implementation notes that apply to the whole page:
- Ground `#f6f7f9`, white cards, onyx `#0D0D0D` accent panels. **Exactly one blue element on this page**: the `3.9%` figure in section 11. Nothing else is blue.
- Compose from the existing primitives: `Section` (`src/components/marketing/Section.tsx:15`), `SectionHead` (`SectionHead.tsx:30`), `Card` (`Card.tsx:10`), `Panel` / `StatPanel` (`StatPanel.tsx:12`, `:56`), `ShotFrame` (`ShotFrame.tsx:31`). Do not hand-roll a card, a heading size or a padding.
- Every H2 below is a full sentence ending in a period (`SectionHead` fires a dev-only warning if a title arrives without terminal punctuation — `SectionHead.tsx:11`, `:40`). FAQ questions end in a question mark, which the component allows.
- Where a screenshot does not exist yet, pass `ShotFrame` a `label` + `hint` and **no** `src` (`ShotFrame.tsx:9-13`). It renders a labelled placeholder in the correct aspect box, so the page ships before the assets pass.
- **No certificate count anywhere on this page** (plan §7a). No number in front of "certificates", no "all 10", no total on the grid in section 5.

---

## Section 1 — Hero  [layout: hero, 2-col — copy left, screenshot right]
H1 (`SectionHead as="h1"`): Certify on site, not at the kitchen table.
Eyebrow: Certificates and compliance
Body: The certificate is the last thing between finishing the work and getting paid, and it is the thing that ends up on the sofa at nine at night. TradePals moves it back to the job. Speak the details into your phone while you are standing at the board, or photograph the board and let AI draft the tables. Then read it, correct it, and sign it off yourself.
Detail (CTA row):
- Button, onyx: `Get started free` -> https://app.tradepals.co/signup
- Button, white utility: `Try the live demo` -> /demo/tools
- Small line under the buttons: Free to use. No subscription, no seats.
Visual: `ShotFrame src="/hero/certificate.png"` — the certificate editor. Ratio 16 / 10, `priority`.
Evidence:
- Speak it: `src/components/dashboard/CertHeaderActions.tsx:74-106` (`toggleAutofill` → records, stops, sends the audio) and `src/app/dashboard/certificates/actions.ts:452-499` (`autofillCertificate`, accepts `audioBase64`).
- Photograph the board: `src/components/dashboard/CertHeaderActions.tsx:108-127` (`onPhotos`) and `src/app/dashboard/certificates/actions.ts:472` ("photo(s) of a paper certificate / consumer-unit board / circuit labels / equipment").
- You review and sign: the editor's own toast wording, `src/components/dashboard/CertHeaderActions.tsx:85` ("Filled from your voice — review below.") and `:116` ("Read N photos — review below."); the signature block on the issued form, `src/components/cert-pdf/CertForms.tsx:709-731`.
- Free to use, no subscription or seats: `src/lib/fees.ts:11` (`PLATFORM_FEE_RATE = 0.039`, the only charge) and `CLAUDE.md` "Gating/access" — no tiers or plans since WEB-326; every feature is available to every account.
- Asset exists: `public/hero/certificate.png`.

---

## Section 2 — Autofill with AI  [layout: 2-col — copy left, screenshot right]
Eyebrow: Autofill with AI
H2: Say it out loud and the boxes fill in.
Body: Press Autofill with AI, talk the way you would talk to your apprentice, and press it again. The client, the installation address, the supply and earthing arrangement, the dates, the observations and the test results are read out of what you said and put in the right boxes. It works the same way on every certificate type, because each form tells the AI exactly which fields and which table columns it is allowed to return.
Detail (three short lines beside the shot):
- One button. First press records, second press fills.
- Works with the phone in your top pocket and the board open in front of you.
- If a recording is too long to send in one go, it tells you to record a shorter clip instead of failing silently.
Visual: `ShotFrame` — the certificate editor's header cluster with `Autofill with AI` mid-recording. No `src` yet. Label: "The certificate editor, filling from voice." Hint: "Crop tight on the PageHeader action cluster with the recording pill active — CertHeaderActions.tsx."
Evidence:
- One button, two presses: `src/components/dashboard/CertHeaderActions.tsx:10-21` (the documented four header actions) and `:74-106`.
- Which fields get filled: `src/app/dashboard/certificates/actions.ts:476` (the returned JSON schema: `client_name`, `installation_address`, `supply_type`, `earthing_type`, `date_of_inspection`, `observations`, `circuits`, …) and `src/lib/certificates-types.ts:138-173` (`CertEditFields`).
- Same header cluster on every type: `src/components/dashboard/CertificateEditor.tsx:200`, `:205`, `:232` (EICR / EIC / MEIWC → `autofillCertificate`) and `src/components/dashboard/SpecialistCertEditor.tsx:118`, `:124`, `:170-173` (the seven specialist types → `autofillSpecialistCert`). Both render the same `CertHeaderActions`.
- Per-type field and column lists: `src/app/dashboard/certificates/actions.ts:557-578` (`detailShape` / `tableShape` are generated from the type's spec) and `src/lib/specialist-certs.ts:60-279` (`SPECIALIST_SPECS`).
- The long-recording message: `src/components/dashboard/CertHeaderActions.tsx:88-95`.

---

## Section 3 — Photo Capture with AI  [layout: 2-col reversed — screenshot left, copy right; the code table sits under the copy]
Eyebrow: Photo Capture with AI
H2: Photograph the board and the schedule fills in.
Body: Take several photos in one go — the consumer unit, the circuit labels, a rating plate, the client's old paper certificate — and they are read together. You get one row per way on the board, in circuit order, with the columns it could read filled and the ones it could not left empty. Where it can see a defect, it drafts the observation with a classification code, the location and a recommended action.
Detail (the four codes, exactly as the app records them):
- C1 — Danger present. Risk of injury. Immediate remedial action required.
- C2 — Potentially dangerous. Urgent remedial action required.
- C3 — Improvement recommended.
- FI — Further investigation required without delay.
Detail (one line under the codes): These are the standard classification codes and the wording from IET Guidance Note 3, because that is what the inspector records against.
Detail (second line under the codes): There is a limit on how much you can send at once. If the photos are too large together it says so and asks for fewer or smaller ones, rather than failing quietly.
Visual: two images side by side inside one `ShotFrame`-style pair — left, the real photograph `public/environments/fuse-board.jpg`; right, `ShotFrame` with no `src`, label "The Schedule of Test Results, drafted from that photo.", hint "Screenshot the circuits grid in CertificateEditor after a photo autofill — CertificateEditor.tsx:29-56."
Evidence:
- Several photos, read together: `src/components/dashboard/CertHeaderActions.tsx:180-190` (`multiple` file input) and `:108-127` (`onPhotos`), `src/app/dashboard/certificates/actions.ts:458` (`images?: {…}[]` — multi-photo capture), `:472` (read every photo and combine them).
- The size limit is real and is surfaced: `src/components/dashboard/CertHeaderActions.tsx:118-121` ("Those photos were too large to send together — try fewer or smaller photos."). This is why the copy says "several", not "as many as you like".
- One row per circuit, in order, columns left empty when unreadable: `src/app/dashboard/certificates/actions.ts:474`, and the form renders a genuine empty box rather than a dash — `src/components/cert-pdf/CertForms.tsx:10-11`.
- The drafted observation carries code, description, location, recommendation: `src/app/dashboard/certificates/actions.ts:403-409` and the schema at `:476`.
- The four codes and their exact wording: `src/lib/certificates-types.ts:68-75` (`OBSERVATION_CODE_META`, headed "IET Guidance Note 3, 2022 — the wording the inspector records against") and `:91` (`OBSERVATION_CODES`).
- The columns that fill: `src/components/dashboard/CertificateEditor.tsx:29-56` (`CIRCUIT_COLS`, in the official form's column order) and `src/lib/certificates-types.ts:102-134`.
- Asset exists: `public/environments/fuse-board.jpg`.

---

## Section 4 — The boundary  [layout: onyx stat panel, full width, text only]
H2: The AI drafts. You review, sign and issue.
Body: This matters more than the speed. Nothing is issued until you have read it. The AI is told to leave out anything it cannot determine and never to invent a value, the certificate stays In progress until you mark it Completed yourself, and your name goes in the declaration and signature block at the bottom of the form. It fills the paperwork in. It does not decide whether an installation is safe, and it does not sign anything.
Detail (three lines across the panel, no figures):
- It omits what it cannot read. The instruction to the model is "never invent values".
- Every field stays editable. You correct it in the same screen you are looking at.
- The declaration carries your name, your position and your registration number, not ours.
Visual: none. Type only, on the onyx panel. This section is deliberately plain.
Evidence:
- "Omit anything you can't determine; never invent values": `src/app/dashboard/certificates/actions.ts:575`; the same rule for the main types at `:474` ("omit only values you genuinely can't determine").
- Review-then-save: `src/components/dashboard/CertHeaderActions.tsx:85` and `:116` (both toasts say "review below"), `:17` (Save "keeps status In progress").
- Status only becomes Completed by an explicit human action, taken from the certificates list: `src/components/dashboard/CertificatesTable.tsx:104` (bulk "mark completed") and `:166` (the row status menu) → `setCertificateStatus` (`src/app/dashboard/certificates/actions.ts:26-40`). Status values: `src/lib/certificates-types.ts:14`, `:58-61`.
- Declaration and signature block, with the inspector's name, position and the contractor's registration: `src/components/cert-pdf/CertForms.tsx:709-731` (EICR) and `:1192-1212` (the shared specialist form). The specialist declaration text itself: `src/lib/specialist-certs.ts:87-88, 116-117, 141-142, 161-162, 209-210, 252-253, 276-277`.
- The certifying electrician confirms the form against the current published version: `src/lib/specialist-certs.ts:8-9`.
- SPARK, the assistant, is explicitly not allowed to create, fill or save a certificate: `src/app/dashboard/assistant/actions.ts:370` and the scripted refusal at `:390`. **Honest caveat:** SPARK *can* propose a status change (`set_certificate_status`, `:157`, `:338`), and every SPARK data change is proposed and only runs after the user taps Confirm (`:364`). So the human still makes the call, but do not write "SPARK cannot touch a certificate at all".

---

## Section 5 — The certificate types  [layout: 3-up grid of white cards; no count, no total, no "and more"]
Eyebrow: What you can issue
H2: Every type follows the layout of the form it is meant to be.
Body: The title block, the form reference, the section order, the boxed field grids, the schedules, the classification key and the declaration all sit where an inspector expects to read them. The EICR and the EIC print as the full multi-page set with their schedules; the rest are single-sheet A4. All of it on your letterhead, with your logo and company details at the top. These are our documents built to the published layouts, not a licensed copy of anyone's model form.
Detail (card title — subtitle):
- EICR — Electrical Installation Condition Report. Inspect and test an existing installation, with coded observations and an overall assessment.
- EIC — Electrical Installation Certificate. Certify new work or an addition, with the schedules attached.
- Minor Works — Minor Electrical Installation Works Certificate. A single-circuit alteration or addition.
- PAT — Portable appliance inspection and test report. An equipment register with a result against every item.
- Fire alarm — BS 5839-1 and BS 5839-6. Design, installation, commissioning or periodic, with the zone and device schedule.
- Emergency lighting — BS 5266-1. Completion or periodic, with the luminaire schedule and the duration test.
- EV charger — BS 7671 Section 722. Earthing arrangement, RCD and DC fault protection, and the network operator reference.
- Solar PV — BS 7671 Section 712 and MCS. DC string tests, inverter details and the commissioning date.
- Battery storage — Electrical energy storage system. Capacity, chemistry, location, fire separation and isolation.
- G98/G99 — DNO connection notification. Notify the network operator of a generator or storage connection.
Detail (one line under the grid): Every one of them gets a reference number the moment you create it, in the form EICR-2026-4821, so it is filed before you have typed anything.
Detail (second line under the grid): Need a form that is not here? Tell us what you issue and how often — [Give feedback](/feedback). What has shipped, and when, is on [What's new](/whats-new).
Visual: `ShotFrame src="/screenshots/app-dashboard-certificates-desktop.png"` under the grid — the certificates list. Ratio 16 / 10.
Evidence:
- The type list, names and descriptions: `src/app/dashboard/tools/page.tsx:59-68`; the full titles and standards: `src/lib/certificates-types.ts:19-30` (`CERT_TYPE_META`).
- The form reference printed on each type: `src/components/cert-pdf/CertForms.tsx:53-64` (`FORM_REF` — e.g. "BS 7671 · IET Model Form (Appendix 6)", "BS 7671 Section 722", "BS 7671 Section 712 · MCS").
- BS 5839-1 / BS 5839-6, Section 722 and Section 712 are in the specs, not just the marketing: `src/lib/specialist-certs.ts:93`, `:117` (fire alarm), `:158`, `:162` (EV), `:180`, `:210` (solar PV).
- Per-type field sets: `src/lib/specialist-certs.ts:61-89` (PAT), `:90-118` (fire alarm), `:119-143` (emergency lighting), `:144-163` (EV), `:164-211` (solar PV), `:212-254` (battery storage), `:255-278` (G98/G99).
- **What the renderer actually does, which is why the copy says "follows the layout" and not "is the model form":** `src/components/cert-pdf/CertForms.tsx:1-11` — "Structure follows the well-known public BS 7671 Appendix 6 layouts (EICR / EIC / MEIWC), the IET Code of Practice appliance register (PAT) and the spec-driven specialist forms". Four types have a bespoke document (`EicrForm:625`, `EicForm:764`, `MeiwcForm:902`, `PatForm:1022`); the other **seven share one generic, spec-driven `SpecialistForm` (`:1128`, dispatched at `:1223`)**. `src/lib/specialist-certs.ts:7-9` states the position in the code itself: field sets "follow the key data of each standard's model certificate — the certifying electrician confirms against the current published form."
- Multi-page is EICR and EIC only: `CertForms.tsx` renders four `FormSheet`s in `EicrForm` (`:629`, `:740`, `:748`, `:753`) and four in `EicForm` (`:768`, `:848`, `:886`, `:891`); `MeiwcForm` (`:905`), `PatForm` (`:1053`) and `SpecialistForm` (`:1139`) each render one.
- A genuine `application/pdf`, not a print dialog: `src/app/pdf/certificate/[id]/pdf/route.ts:6-27`.
- Your logo and company block: `src/app/pdf/certificate/[id]/page.tsx:70-81` (the `electricians` read: `business_name`, `logo_url`, `phone`, `email`, `company_number`, `company_email`, `based_city`, `operating_city`, `invoice_brand_color`) and `src/components/cert-pdf/CertForms.tsx:39-49` (`Biz`). Note the code's own caveat at `page.tsx:72-75`: there is no street-address column yet (WEB-411), so `based_city` stands in as the address line. Do not promise a full postal letterhead.
- Auto-stamped reference `{TYPE}-{YYYY}-{4 digits}`: `src/lib/certificates-types.ts:39-46` (`newCertReference`).
- `/feedback` and `/whats-new` both exist: `src/app/(marketing)/feedback`, `src/app/(marketing)/whats-new`.
- Asset exists: `public/screenshots/app-dashboard-certificates-desktop.png`.
- Gap: the number of forms we hold against a competitor's is deliberately absent. For the founder's record only, Electraform advertises "Choose from over 60 different certificates and reports" (https://www.electraform.co.uk/certificates, re-fetched and confirmed 2026-07-30). That figure must not appear on any page, and neither must ours.

---

## Section 6 — The job record  [layout: 2-col — copy left, screenshot right]
Eyebrow: Where it lives
H2: A certificate belongs to a job, not a folder.
Body: A form library gives you a PDF and leaves you to file it. Here the certificate is attached to the job, and the job already knows who the customer is. Link the two and the client name, address, phone and email come off the customer record, so you are not retyping an address you have typed three times already. The job's Certificate tab tells you, for each certificate, whether it is issued, in progress or not started, and what is outstanding before it can be issued.
Detail:
- Open the job, open the Certificate tab, open the certificate. One trail, no searching.
- Link it to a customer and the client details fill themselves from the contact record.
- Your engineers can be given the certificate tools without being given the money. Values and quotes are hidden from them in the database read, not just greyed out on screen.
Visual: `ShotFrame` — a job record with the Certificate tab open. No `src` yet. Label: "The job's Certificate tab." Hint: "Screenshot /dashboard/jobs/<id> with the Certificate tab selected — JobCertificates.tsx."
Evidence:
- Certificates hang off a job: `src/lib/certificates.ts:23` and `:35` (`job_id` on every row), `src/components/dashboard/JobCertificates.tsx` (the Certificate tab owns link and unlink), `src/app/dashboard/jobs/[id]/page.tsx:178-189`, `:466`.
- Client details pulled from the linked job's customer: `src/components/dashboard/CertCustomerLinkCard.tsx:11-16`.
- "Outstanding before issue" on the tab: `src/app/dashboard/jobs/[id]/page.tsx:78-82` (`certOutstanding`) and `src/components/dashboard/JobCertificates.tsx:71-74`. **Read this before rewording it:** the line is one of three canned sentences derived from the certificate's status, not a computed checklist of missing fields. "Tells you what is outstanding" is true; "shows you which fields are still empty" would not be.
- Staff get certificates by default and money never reaches them: `src/app/dashboard/tools/page.tsx:38-43` and `:158-166` (`use_certificates` gates the certificate tiles; `create_quotes` / `view_financials` gate Quote and Invoice), `src/lib/team-types.ts:95-106` (`EMPLOYEE_BUNDLE` — `use_certificates: true`, `create_quotes: false`, `view_financials: false`); `CLAUDE.md` "Employee access model (WEB-413)" — `lib/jobs.ts` omits the money columns from the read, plus the `guard_job_mutation` trigger.

---

## Section 7 — The compliance tools  [layout: 3-up grid of white cards, two rows]
Eyebrow: The rest of the compliance job
H2: The paperwork either side of the certificate is here too.
Body: The certificate is one document. The day also produces test schedules, board legends, callout reports, risk assessments and, when you find something dangerous, a notice you have to leave behind. Every one of them fills by voice, and all but the RAMS pack also fill from a photo. They save into your Documents library, and the callout report can be filed against the job, the project or the customer.
Detail (card title — subtitle):
- Schedule of Test Results. One row per circuit across the Generic Schedule columns: ring continuity, R1+R2, insulation resistance at the test voltage, polarity, measured Zs, RCD disconnection time, RCD and AFDD test buttons. Fill it by voice or from a photo of your handwritten sheet, then export a real Excel file or save it to Documents.
- Circuit schedule. The consumer-unit door legend: way, designation, wiring, reference method, protective device, rating, live and CPC sizes, RCD. Print it, or save it to Documents.
- Service and callout report. Reported fault, findings, work carried out, parts used and recommendations, with the customer's name against it. Talk through the visit once and the five sections write themselves. Save it as a PDF against the job, the project or the customer.
- RAMS pack. A standard electrical risk assessment and method statement to start from — safe isolation, working at height, asbestos, dust, hot works — each hazard scored likelihood by severity and banded, with the method steps and the PPE list. Fill it by voice, then print it to PDF. Tailor it for the site, because a generic pack is not a site-specific assessment.
- Electrical Danger Notification. The one-page notice you leave when an installation is dangerous or potentially dangerous: what you found, what you did, whether it is isolated, and who received it. C1 and C2 only, as it should be.
- Nine calculators. See below.
Visual: `ShotFrame src="/screenshots/app-dashboard-tools-desktop.png"` above the grid — the tools catalogue as the engineer sees it. Ratio 16 / 10. Optionally a second row of small shots: `/screenshots/app-dashboard-tools-tests-desktop.png`, `/screenshots/app-dashboard-tools-edn-desktop.png`, `/screenshots/app-dashboard-tools-rams-desktop.png`.
Evidence:
- The catalogue and each tool's own description: `src/app/dashboard/tools/page.tsx:71-125`.
- Schedule of Test Results columns: `src/lib/tests-types.ts:11-32`; voice and photo fill: `src/components/dashboard/TestsTool.tsx:123-141`; genuine `.xlsx` export via `exceljs` and save to Documents: `:143-198`.
- Circuit schedule columns: `src/components/dashboard/CircuitScheduleTool.tsx:33`; it is a legend, not a test record: `:47`; print + save to Documents: `:174`, `:177`, `:153`.
- Service report sections and the customer signature field: `src/components/dashboard/ServiceReportTool.tsx:35-41` and `:349-351`; the job / project / customer link is passed through to `addDocument`: `:267-276`, picker at `:323-343`.
- RAMS content and scoring: `src/lib/rams.ts:16-96` (hazards, `DEFAULT_METHOD`, `DEFAULT_PPE`, `riskScore`, `riskBand`); "not a substitute for a site-specific assessment": `src/lib/rams.ts:1-6`.
- EDN: `src/lib/edn.ts:1-8` (the notice, per BS 7671 / IET Guidance Note 3), `:35-47` (`DANGER_CODE_META` — C1 and C2 only), `:49-54` (isolation options), `:12-33` (the fields).
- Voice on every one of these tools, and **the exact photo coverage**: `src/components/dashboard/ToolAssist.tsx:8-20` and `:167-248`, registered per tool — `TestsTool.tsx:141` `{ camera: true }`, `CircuitScheduleTool.tsx:108` `{ camera: true }`, `ServiceReportTool.tsx:136` `{ camera: true }`, `EdnTool.tsx:63` `{ camera: true }`, **`RamsTool.tsx:70` `{ camera: false }` — the RAMS pack is voice-only, with no photo capture.** Wired in at `src/app/dashboard/tools/{tests,circuit-schedule,service-report,rams,edn}/page.tsx`.
- **Where each one saves, which is why the copy no longer says "into the job's documents":** `TestsTool.tsx:188` and `CircuitScheduleTool.tsx:153` call `addDocument` with **no** `jobId`, so those files land in Documents unlinked. `RamsTool.tsx:75` is `window.print()` only — the RAMS pack has no save-to-Documents path at all. Only `ServiceReportTool.tsx:267-276` passes `jobId` / `projectId` / `contactId`. `addDocument`'s signature: `src/app/dashboard/documents/actions.ts:12-22`.
- Assets exist: `public/screenshots/app-dashboard-tools-desktop.png`, `-tools-tests-desktop.png`, `-tools-edn-desktop.png`, `-tools-rams-desktop.png`, `-tools-circuit-schedule-desktop.png`, `-tools-service-report-desktop.png`.

---

## Section 8 — Calculators  [layout: 3-up grid, small text cards; or a two-column list]
Eyebrow: On the tools
H2: The calculators sit in the same app as the certificate.
Body: Nine of them, for the arithmetic you would otherwise do on the back of a wago packet. Each one prints the regulation it works from, and the formula where there is one, so you can check it.
Detail (name — what it gives you):
- Cable size — the design current and your correction factors give the tabulated capacity the cable has to meet.
- Voltage drop — mV/A/m, current and run length give the drop in volts and as a percentage, checked against the 3% or 5% limit.
- Max Zs — the device type and rating give the maximum earth fault loop impedance, plus the figure to compare against when the reading was taken cold.
- Adiabatic — fault current, disconnection time and the k factor give the minimum CPC size.
- Conduit and trunking fill — cable cross-section against the space factor of the containment.
- Load and diversity — connected load and the diversity allowance give the assessed maximum demand.
- R1+R2 expected — the per-metre resistances and the run length give the reading you should be seeing.
- RCD disconnection time — what the device has to do at half, one and five times its rated tripping current: no trip at half, then the maximum permitted times.
- Lighting — the lumen method gives the number of luminaires needed for the target lux.
Detail (honesty line under the grid, keep it): The tables in BS 7671 and the On-Site Guide are copyright, so we do not copy them in. You read the figure from your own copy and enter it, and the calculator does the sum. That way the answer is against the edition you actually hold.
Visual: `ShotFrame src="/screenshots/app-dashboard-tools-calculators-mobile.png"` — the calculators on a phone. Ratio 9 / 16 if used as a phone-shaped shot, otherwise use `-calculators-desktop.png` at 16 / 10.
Evidence:
- The nine and what each computes: `src/lib/calculators.ts:36-250` (cable size `:37-57`, voltage drop `:58-90`, max Zs `:91-118`, adiabatic `:119-137`, conduit fill `:138-165`, load/diversity `:166-181`, R1+R2 `:182-202`, RCD time `:203-227`, lighting `:228-249`). Nine entries, matching the nine tiles at `src/app/dashboard/tools/page.tsx:91-99`.
- The `ref` line is genuinely rendered under every calculator: `src/components/dashboard/CalculatorsTool.tsx:92`. It carries a formula on six of the nine (`calculators.ts:41`, `:62`, `:95`, `:123`, `:170`, `:186`) and a regulation reference only on conduit fill (`:142`) and RCD time (`:207`) — hence "the regulation it works from, and the formula where there is one", not "the formula" flat.
- The 3% / 5% limit is a selectable input and is checked: `calculators.ts:72-73`, `:86-87`.
- Max Zs cold-reading figure: `calculators.ts:115` ("Max Zs when tested at ambient (×0.8)", GN3 rule-of-thumb temperature correction).
- RCD times, exactly as the tool states them: `calculators.ts:221` (at ½ IΔn — "No trip", "must NOT operate"), `:222` (at IΔn), `:223` (at 5 × IΔn).
- Lighting returns luminaire counts only: `calculators.ts:245-246` ("Luminaires (exact)" and "Luminaires needed"). It does **not** compute spacing, despite the tile blurb at `tools/page.tsx:99` saying "fittings + spacing" — the copy above deliberately omits spacing.
- The copyright position, stated in the module header: `src/lib/calculators.ts:4-11`.
- Assets exist: `public/screenshots/app-dashboard-tools-calculators-desktop.png` and `-mobile.png`.

---

## Section 9 — Handover pack  [layout: 2-col — copy left, screenshot right]
Eyebrow: What the client keeps
H2: The client gets one branded pack, not a pile of attachments.
Body: Pick the job. Its completed certificates and the files you have saved against it are already ticked. Press Build pack and you get a single PDF with your cover page, a summary page for each certificate, and the PDFs and photos you picked merged onto the end. It saves into Documents against that job, so the copy you sent and the copy you hold are the same file.
Detail:
- Choose a customer or a job and the selection is made for you.
- Your cover, your logo, your brand colour.
- Anything that cannot be merged into a PDF — a spreadsheet, for instance — is still listed in the contents, so nothing quietly disappears.
Visual: `ShotFrame src="/screenshots/app-dashboard-tools-handover-desktop.png"` — the handover pack builder. Ratio 16 / 10.
Evidence:
- Branded cover, a summary page per certificate, real files merged on the end, saved and indexed into Documents against the picked job: `src/app/dashboard/tools/handover/actions.ts:10-16`, `:36-60`, `:186-198` (`job_id: input.jobId ?? null`).
- Only **completed** certificates are pre-ticked for a job: `src/components/dashboard/HandoverTool.tsx:74` (`c.jobId === id && c.status === "completed"`). Defaults from the picked job or customer: `:69-105`.
- **What can and cannot be merged, which is why the copy no longer promises "test schedules and RAMS merged onto the end":** `handover/actions.ts:157-171` merges PDFs, JPEGs and PNGs and pushes everything else onto `skipped` — the comment at `:165-166` reads "Spreadsheets and other non-page formats can't be merged into a PDF". The Schedule of Test Results exports as `.xlsx` (`TestsTool.tsx:143-158`), so it lands in the contents, not in the pack. The RAMS pack is print-only (`RamsTool.tsx:75`), so it is only in the pack if the electrician saved their printed PDF into Documents first.
- Unmergeable files are listed in the contents: `src/components/dashboard/HandoverTool.tsx:164` and `:248`.
- Branding fields read for the cover: `src/app/dashboard/tools/handover/actions.ts:45-50` (`business_name`, `logo_url`, `invoice_logo_url`, `invoice_brand_color`, `service_area`, `email`, `phone`), applied at `:118-129`.
- Asset exists: `public/screenshots/app-dashboard-tools-handover-desktop.png`.

---

## Section 10 — On the phone  [layout: 2-col — phone shot left, copy right, App Store badge under the copy]
Eyebrow: Where the work happens
H2: It is built for the phone in your hand at the board.
Body: The camera button opens the rear camera, not a file picker. The certificate editor, the test schedule and the calculators are all built to work on a phone screen, and there is a TradePals app on the App Store. Whatever you fill in standing at the consumer unit is the same record the office opens.
Detail:
- Photo capture opens the rear camera straight away.
- Download opens a real PDF the phone can save or share, not a print dialog.
- The same account, the same certificate, on the van phone and the office desk.
Visual: `ShotFrame src="/screenshots/app-dashboard-certificates-new-mobile.png"` at ratio 9 / 16, plus the existing named export `AppStoreBadge` (`src/components/ui/AppStoreBadge.tsx:15`).
Evidence:
- Rear camera, not a file picker: `src/components/dashboard/CertHeaderActions.tsx:183-195` (`capture="environment"`), same on the tools at `src/components/dashboard/ToolAssist.tsx:221-232`.
- A genuine `application/pdf` rather than a print dialog: `src/app/pdf/certificate/[id]/pdf/route.ts:6-27`. **Behaviour to get right in the copy:** the button saves the form and then opens the PDF in a new tab for the browser's own viewer — `src/components/dashboard/CertHeaderActions.tsx:18-21` ("opens the rendered certificate in a NEW TAB (WEB-434); the user saves it from the browser. No auto print dialog") and `:130-152`. It is not a direct file download, so write "opens a real PDF you can save or share", never "downloads to your phone".
- **`AppStoreBadge` must be given the URL.** Its default is `href = "#"` (`src/components/ui/AppStoreBadge.tsx:16`); every existing caller passes it explicitly — `src/components/Hero.tsx:34` and `src/components/Navbar.tsx:25` both render `<AppStoreBadge href={APP_STORE_URL} />`. Do the same here. `APP_STORE_URL = "https://apps.apple.com/gb/app/tradepals/id6759353111"` at `src/lib/links.ts:13`.
- Assets exist: `public/screenshots/app-dashboard-certificates-new-mobile.png`, `public/app-store-badge.png`.
- Gap: no claim is made here about a native certificate editor inside the iOS app. Everything described above is the surface in this repo, which is responsive and camera-enabled. Say "there is a TradePals app on the App Store", not "the certificate editor is in the iPhone app".

---

## Section 11 — What it costs  [layout: onyx stat panel; the 3.9% figure is the page's one blue element]
H2: Certifying costs nothing.
Body: There is no certificate module, no compliance add-on and no per-seat price. Everything on this page is included for everyone in the firm. The only money TradePals takes is 3.9% of an invoice that your customer pays through the app — and if they pay you by bank transfer or in cash, nothing.
Detail (the three figures on the panel):
- £0 — to use the certificates, the tools and the calculators, for everyone in the firm.
- 3.9% — only on an invoice paid through the app. Rendered in blue `#007AFF`; the only blue on the page.
- £0 — in a quiet month.
Detail (the comparison line under the figures, and the link): For contrast, Tradify publishes £34 to £44 per user per month. Ten people on their £37 Pro plan is £4,440 a year before anyone has issued a certificate. Prices as published on 30 July 2026 — see [Coming from Tradify or Commusoft](/switch).
Visual: none. Figures and type on the onyx panel.
Evidence:
- 3.9%, and nothing else: `src/lib/fees.ts:11` (`PLATFORM_FEE_RATE = 0.039`) and `:1-10` (the single web-side source of truth, in lockstep with the edge function).
- Nothing is gated, no seats, no tiers: `CLAUDE.md` "Gating/access" — "no tiers/plans since WEB-326 (PAYG pivot): every feature is available to every account". Note the wording rule: never "free plan" or "even on the free plan", because there are no plans.
- No fee on cash or bank transfer: the fee is taken on a payment made through the app — `src/lib/fees.ts:17-24` (`commissionOf` / `netOf` apply to the paid amount) and the existing live copy at `src/app/(marketing)/pricing/page.tsx:90-97` ("Quiet month? Pay nothing." · "Paid by bank transfer or cash? No fee.").
- Tradify's published pricing: Lite "£34 per user/month", Pro "£37 per user/month", Plus "£44 per user/month", each with a 14-day free trial, plus an unpriced Custom tier. https://www.tradifyhq.com/en-gb/pricing — **re-fetched and confirmed unchanged 2026-07-30.** Arithmetic: £37 × 10 users × 12 months = £4,440. Checked.
- Commusoft is deliberately not priced here: they do not publish pricing (quote-only after a demo). Do not put a number against them.
- `/switch` is in `UNBUILT_ROUTES` (`src/components/marketing/nav-data.ts:27-35`) and the directory `src/app/(marketing)/switch` does not exist yet. Render this link through `resolveLink` (`nav-data.ts:81-87`) with `fallback: "/#switch"` — the pattern already used at `nav-data.ts:209` — or omit the link and keep the sentence.

---

## Section 12 — FAQ  [layout: accordion]
H2: These are the questions that come up most.
Detail (question — answer):
- Is this your own form, or the model form? — It is our document, built to the layout of the model form for that standard: the same title block, the same form reference, the same section order, the same boxed grids and schedules, the same classification key and the same declaration. We do not sell a licensed copy of anyone's model form, and we do not reproduce the copyright tables out of BS 7671. The EICR and the EIC print as the full multi-page set with their schedules; the rest are single-sheet A4, on your letterhead.
- Does the AI sign the certificate? — No. It drafts, and it is told to leave out anything it cannot determine rather than guess. You read every box, correct what is wrong, and the declaration and signature block carry your name, your position and your registration number. The certificate stays In progress until you mark it Completed yourself.
- Can I get an old paper certificate into the system? — Photograph it. The fields are read off the photo into a new record, and you correct anything the camera could not see.
- Can my engineers issue certificates without seeing what the job is worth? — Yes. Certificate tools are on for staff by default, and quotes, invoices and job values are off. The money columns are left out of the database read for those accounts, so it is not just hidden on the screen.
- What happens to the certificate once it is signed? — It stays on the job, and you open it as a PDF or drop it into a branded handover pack with the files you have saved for that job. Send it to the customer however you normally send things.
- The form I need is not listed. Can you add it? — Tell us which one and how often you issue it. Adding a type is a data spec for us, not a rebuild, so it is worth asking. What has shipped, and when, is on What's new.
Visual: none.
Evidence:
- Layout fidelity and its limits: `src/components/cert-pdf/CertForms.tsx:1-11` ("Structure follows the well-known public BS 7671 Appendix 6 layouts…"), the four bespoke forms at `:625`, `:764`, `:902`, `:1022` and the one shared `SpecialistForm` at `:1128` / `:1223`; `src/lib/specialist-certs.ts:7-9`. Copyright position: `src/lib/calculators.ts:4-11`. Page counts: `CertForms.tsx:629, 740, 748, 753` (EICR) and `:768, 848, 886, 891` (EIC) vs one `FormSheet` at `:905`, `:1053`, `:1139`. A4 PDF: `src/app/pdf/certificate/[id]/pdf/route.ts:6-27`.
- Never invent values: `src/app/dashboard/certificates/actions.ts:575`, `:474`. Declaration and signatures: `src/components/cert-pdf/CertForms.tsx:709-731`, `:1192-1212`. Status: `src/lib/certificates-types.ts:14`, `:58-61`; marked Completed by hand from the list — `src/components/dashboard/CertificatesTable.tsx:104`, `:166`.
- Photograph a paper certificate: `src/app/dashboard/certificates/actions.ts:472`, `:501-507` (`extractCertFromImage`).
- Staff access and server-side money-blindness: `src/app/dashboard/tools/page.tsx:38-43`, `:158-166`; `src/lib/team-types.ts:95-106`; `CLAUDE.md` WEB-413 (`lib/jobs.ts` omits the money columns; `guard_job_mutation` trigger).
- Open as a PDF and hand over: `src/components/dashboard/CertHeaderActions.tsx:130-152`, `src/app/dashboard/tools/handover/actions.ts:10-16`. Sending is out of the app on purpose — there is no in-app certificate email today (`src/lib/email/templates.ts:413-419` records the certificate email as WEB-355, not deployed), so the answer says "however you normally send things" and does not promise one.
- Adding a type is a data spec, not a schema change: `src/lib/specialist-certs.ts:31-44` (`SpecialistSpec` drives editor and PDF) and `:41-44` (`type_data` jsonb, so no migration per type); plan §7a "Standing note".

---

## Section 13 — Final CTA  [layout: onyx panel, centred]
H2: Certify the job before you leave it.
Body: Free to use. No subscription, no seats, no certificate module to buy.
Detail:
- Button, on-panel primary: `Get started free` -> https://app.tradepals.co/signup
- Button, on-panel utility: `Try the live demo` -> /demo/tools
Visual: none.
Evidence: `src/lib/links.ts:24` (`APP_SIGNUP_URL`); `src/app/demo/tools/page.tsx`; `src/lib/fees.ts:11`.

---

## Claims removed in fact-check

Recorded so nobody puts them back.

1. **"The certificates are the real model forms, not a rebuild." / FAQ: "Is this the real form, or your version of it? — The real one."** Deleted. Seven of the ten types render through one generic, spec-driven `SpecialistForm` (`CertForms.tsx:1128`, dispatched at `:1223`), and the code's own words are "Structure **follows** the well-known public BS 7671 Appendix 6 layouts" (`:8-9`) with `specialist-certs.ts:7-9` saying the field sets "follow the key data of each standard's model certificate — the certifying electrician confirms against the current published form." Claiming we ship "the real one" also claims a licence to the IET model forms that we do not hold, and it contradicts our own copyright position on the calculators (`calculators.ts:4-11`). Replaced with "follows the layout of the form it is meant to be" plus an explicit "not a licensed copy of anyone's model form".
2. **"Multi-page A4" as a claim about every type.** Narrowed to EICR and EIC. `MeiwcForm`, `PatForm` and `SpecialistForm` each render a single `FormSheet`.
3. **"…and everyone on the job sees the same state."** Deleted, not rescued. Every certificate read in this repo is scoped to the individual user, not the account: `certificates.ts:55` (`listCertificates`), `:86`, `:155` (`getCertEditFields`), `:284`, plus `setCertificateStatus` at `actions.ts:36`. `getLinkedCerts` (`lib/jobs.ts:322-333`) relies on an RLS policy that lives in the mobile repo and cannot be verified from here, and the editor read would refuse to open another user's certificate anyway. **Founder decision needed if this is meant to be a shared-firm feature** — see open question 4.
4. **"all of it saves into the job's documents"** (section 7) and **"Print it or save it to the job"** (circuit schedule card). The tests and circuit-schedule tools call `addDocument` with no `jobId`; the RAMS pack has no save path at all, only `window.print()`. Rewritten to "your Documents library", with the service report named as the one that takes a job/project/customer link.
5. **"All of it fills by voice or from a photo"** (section 7). RAMS is registered `{ camera: false }` (`RamsTool.tsx:70`). Rewritten to "Every one of them fills by voice, and all but the RAMS pack also fill from a photo."
6. **"the actual test schedules and RAMS merged onto the end"** (section 9). The merger skips everything that is not a PDF, JPEG or PNG (`handover/actions.ts:157-171`), and the test schedule exports as `.xlsx`. Rewritten to "the PDFs and photos you picked", with the spreadsheet caveat kept in the detail line.
7. **"The certificates and the saved files for that job are already ticked."** Narrowed: only *completed* certificates are pre-ticked (`HandoverTool.tsx:74`).
8. **"Lighting — … and the spacing."** Deleted. The calculator returns luminaire counts only (`calculators.ts:245-246`), even though the tools-catalogue blurb at `tools/page.tsx:99` says "fittings + spacing". That blurb is the thing that is wrong, not the calculator.
9. **"Each one shows the formula it is using."** Softened. Conduit fill (`calculators.ts:142`) and RCD time (`:207`) carry a regulation reference with no formula.
10. **"RCD disconnection time — the maximum permitted times at a half, one and five times…"** Corrected. At ½ IΔn the requirement is that the device must *not* operate (`calculators.ts:221`).
11. **"Take as many photos as you like in one go."** Softened to "several", because the tool's own error path exists for exactly this (`CertHeaderActions.tsx:118-121`).
12. **"`AppStoreBadge` … already points at https://apps.apple.com/…"** Wrong. Its default `href` is `"#"` (`AppStoreBadge.tsx:16`); the URL must be passed in. Evidence line corrected.
13. **"Download gives you a real PDF the phone can open and share."** Corrected to "opens". The button saves, then opens the PDF in a new tab; it is not a direct download (`CertHeaderActions.tsx:18-21`, `:130-152`).
14. **"The job's Certificate tab shows what is still outstanding before it can be issued."** Kept, but the evidence now records that this is one of three canned status-derived sentences (`jobs/[id]/page.tsx:78-82`), so nobody upgrades it later to "shows which fields are still empty".
15. **Tone fixes.** Three H2s were fragments rather than full sentences and were rewritten: section 8 ("Nine calculators, in the same app as the certificate."), section 9 ("One branded pack, not eleven attachments." — "eleven" was also an invented figure) and section 12 ("The questions electricians actually ask." — an unsourced claim about what electricians ask). "while you are stood at the board" → "standing at the board". "for everyone on the firm" → "in the firm".
16. **Line-number repairs.** `nav-data.ts:28-36` → `:27-35`. `CertForms.tsx:52-60` → `:53-64`. `CertForms.tsx:38-50` → `:39-49`. `pdf/certificate/[id]/page.tsx:76-91` → `:70-81`. `handover/actions.ts:44-49` → `:45-50`. `HandoverTool.tsx:162-166` → `:164`. `edn.ts:34-46` → `:35-47`; `edn.ts:15-31` → `:12-33`. `CertCustomerLinkCard.tsx:12-17` → `:11-16`. `ServiceReportTool.tsx:35-40` → `:35-41`. `CertHeaderActions.tsx:14-18` → `:10-21`; `:18` (Save keeps In progress) → `:17`. `tests-types.ts:12-32` → `:11-32`. `rams.ts:16-97` → `:16-96`. `tools/page.tsx:72-119` → `:71-125`. `pdf/route.ts:5-23` → `:6-27`. `certificates/actions.ts:452-495` → `:452-499`.

## Checks that passed

- Fee: `PLATFORM_FEE_RATE = 0.039` at `src/lib/fees.ts:11`. No "free plan" or tier language anywhere on the page.
- No certificate count on the page. The ten types are named, which plan §7a explicitly permits. "Nine calculators" is not a certificate count.
- No exclamation marks, no hype adjectives, no American spellings. British English throughout.
- Every asset the spec names exists in `public/`, all fourteen of them.
- Tradify £34 / £37 / £44 per user per month re-fetched 2026-07-30, unchanged. £37 × 10 × 12 = £4,440, correct. Commusoft left unpriced, as the plan requires.
- Electraform's "over 60" re-fetched and confirmed, and correctly kept off the page.
- Voice fills a certificate, which is what this page claims. Nothing here claims voice-to-invoice. NICEIC and NAPIT are not mentioned. No recurring jobs, no "50+ integrations", no parts ordering.
- The four observation codes match `OBSERVATION_CODE_META` word for word.
- `use_certificates: true` in `EMPLOYEE_BUNDLE` (`team-types.ts:96`), so "certificates are on for staff by default" holds.
- `/feedback` and `/whats-new` exist; `/switch` does not, and the spec now routes that link through `resolveLink`.

---

## Open questions for the founder
1. **Certificate templates.** Scanning a blank form you already use creates one of your own templates (`createBlueprintFromImage`, src/app/dashboard/certificates/actions.ts:631-679), but the comment at `:629` says filling an instance still happens in the phone app, not on the web. It is also gated on the `cert_templates` capability, which is `false` for employees (`team-types.ts:97`). I have left templates off this page entirely rather than sell a half-path. Say the word if you want a line about it and I will write one that is true on both surfaces.
2. **Handover pack labels newer types wrong.** `CERT_TYPES` in src/app/dashboard/tools/handover/actions.ts:17 stops at `ev_charger`, so a Solar PV, battery storage or G98/G99 certificate added to a pack falls back to the EICR label on its summary page. Section 9's copy avoids the issue, but it is a real bug worth a ticket before this page drives traffic at the feature.
3. **Section 11's Tradify comparison.** It is sourced, dated and re-verified today, but it is the only competitor mention on the page, and /switch is meant to carry that argument. Happy to cut the two sentences and leave the £0 and 3.9% figures alone if you would rather this page stayed purely about the product.
4. **Are certificates meant to be firm-wide or personal?** Every certificate read in the web app is `.eq("electrician_id", ctx.userId)`. If a 25-person firm expects the owner to see and open an engineer's certificate, that does not work today, and it is a bigger problem than a copy problem — the whole "your engineers certify, you keep the money view" story on this page assumes the owner can see the output. Section 6 no longer claims it. Worth a ticket either way.
5. **The RAMS pack cannot reach the handover pack on its own.** It prints, but it never saves to Documents, so it can only end up in a client pack if the electrician saves the printed PDF and re-uploads it. Same for the test schedule, which only exports as Excel and therefore cannot be merged. Two small tickets would make section 9's promise fully true rather than carefully worded.
