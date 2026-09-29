# "Be the Electrician" — Release QA Checklist (WEB-246)

A manual pass/fail walkthrough of the web Control Center. Run it on the live app as a
working electrician would. Tick each step; flag any ❌. Flow correctness > polish.

Sections:
- **A. End-to-end workflow** — the manual walkthrough (you run this)
- **B. Action → destination map** — every control's destination (agent-traced; ❌ = mismatch)
- **C. Backend / email / edge-function flows** — wiring status (agent-traced)
- **D. Dead / stubbed controls** — known "coming soon" / placeholder spots

---

## A. End-to-end workflow walkthrough

### A1. Sign up & verify
- [ ] Sign up with a new email → **verification email arrives** → link verifies and lands you in onboarding/dashboard.
- [ ] Onboarding creates your `electricians` profile (business name, etc.).
- [ ] Sign out → sign back in → session sticks (no spurious logout — WEB-135).
- [ ] Forgot password → **reset email arrives** → reset form works → new password logs in.

### A2. Inbox → lead
- [ ] Inbox loads (Gmail connected shows real email; project comments show).
- [ ] Connect Gmail (if not) → consent → threads appear.
- [ ] Create a job from an inbound email → lands on the editable job, pre-filled from the email.

### A3. Create & fill a job
- [ ] "+ Create A New Job" → opens an **empty editable job detail** (not New Quote).
- [ ] Fill customer name → phone → email → address across a couple of edits → the linked **Customer** record ends up with **all** of them (WEB-263).
- [ ] Set Status, Priority, Target/Scheduled date, Duration, Labels — each persists + shows on the Properties panel.
- [ ] (Admin) Assign the job to a staff member → **Assignee updates immediately** on Properties (WEB-271); the assignee, opening that job, sees their name (not "Unassigned").

### A4. Quote
- [ ] Generate/edit a quote (AI estimate or official quote).
- [ ] **Send quote** → customer receives → the customer quote/booking page works.
- [ ] *(Known gap: the quote **PDF** is generated app-side, not on web — see C.)*

### A5. Schedule / dispatch
- [ ] Job appears on the Schedule (day/week); drag to reschedule persists.
- [ ] (Admin) Reassign from the schedule/job → reflected everywhere live (second tab updates within ~1s — WEB-270).

### A6. Do the work → complete
- [ ] Set status to on-site/in-progress (a **non-admin assignee** can do this — WEB-273).
- [ ] Add **proof of work** photos + description (assignee can too).
- [ ] **Mark complete** → auto-sends the invoice (when there's an amount + email); a failed auto-send leaves a sane payment state, not stuck (WEB-264).

### A7. Invoice → paid
- [ ] **Send invoice** → customer gets a **Stripe payment link** email.
- [ ] Customer pays via the link → invoice **status flips to paid** (Stripe webhook).
- [ ] Mark invoiced / mark paid manually → the **amount is locked** + reporting "outstanding" stays correct even if you edit the job value after (WEB-264).

### A8. Certificate
- [ ] Create/scan a certificate (EICR/EIC/MEIWC); save fields; OCR-from-image works.
- [ ] *(Known gap: certificate **PDF + email** is app-side only on web — see C.)*
- [ ] Delete the **project** a cert is linked to → the **certificate survives** (unlinks, not deleted — WEB-265).

### A9. Customer record
- [ ] Customer detail shows job history + **Invoices + Quotes** cards + certificates; tags; notes + activity.
- [ ] Inline-edit every field; merge duplicates; the **duplicate warning** appears when name/phone/email matches another.

### A10. Team
- [ ] Invite a member → **invite email arrives** → claim link → account active with the **right role + permissions**.
- [ ] Remove a member (confirm) → they lose access; resend a pending invite; Active/Invited/Expired pills correct.
- [ ] Change a member's role/permission → it takes effect for them **within ~1s, no re-login** (WEB-272).

### A11. Money / payouts
- [ ] Stripe Connect onboarding completes (bank details).
- [ ] Request a payout → succeeds (or returns a clear reason: not-ready / below-minimum / no-balance).

### A12. Documents · Network · Developers
- [ ] Documents: upload, folder + tag, link to a job/project/customer, preview, download.
- [ ] Network: pass a lead (referral email sends / invites a new electrician).
- [ ] Developers: create + revoke an API key (returns the secret once).

---

## B. Action → destination map (agent-traced)

**All create buttons + row "Open" actions are correct** — Jobs/Customers/Projects "+ Create" land on the new editable detail; rows open their detail; Tools cards route correctly; Quotes/Invoices pages redirect to the Jobs list filtered by status (by design).

**❌ Flagged mismatch — `JobLinks.tsx` (Job detail → "Linked" chips):**
| Chip | Currently goes to | Should go to | 
|---|---|---|
| **Quote** | `/dashboard/quotes` (list) | the job's quote (e.g. `/dashboard/quotes/${jobId}`) |
| **Invoice** | `/dashboard/invoices` (list) | the job's invoice (e.g. `/dashboard/invoices/${jobId}`) |
| **Certificate** | `/dashboard/certificates` (list) | that cert's detail (`/dashboard/certificates/${certId}`) |

> The chips look like references to a *specific* document but route to the list page. `jobId`/`certId` are available in the component. ⚠️ Confirm the exact target route first (the Quotes/Invoices top-level pages redirect to Jobs, so the real "detail/builder" route should be used). **Recommend filing a small fix ticket** — left unfixed here to avoid guessing the route.

**⚠️ Dead components (not wired to any page):** `QuotesTable.tsx`, `InvoicesTable.tsx` — defined but unused (the Quotes/Invoices pages redirect to the Jobs list). Tools "Certificate" card → `/dashboard/certificates` (no `/new` route — goes to the list).

---

## C. Backend / email / edge-function flows (agent-traced)

✅ **Wired:** email verification · password reset · staff invite + auto-claim · invoice send → Stripe link → paid (webhook) · quote send (email) · account deletion (JWT-guarded) · Gmail OAuth + send/modify · payout request · Stripe Connect onboarding · referral/lead-pass · API keys · job-assignment notify (app push).

⚠️ / ❌ **Gaps to confirm before launch:**
| Flow | Status | Action |
|---|---|---|
| **Xero / QuickBooks / FreeAgent connect** | ❌ web-stubbed | Web shows "connect in the app"; only disconnect works on web. Confirm that's the intended launch state. |
| **Certificate PDF + email** | ❌ web-stubbed | Save/scan only on web; PDF + send are app-side. Confirm app-only is acceptable, or backlog web parity. |
| **Quote PDF** | ⚠️ app-only | Email send is wired; PDF generation is app-side. |
| **Assignment notification** | ⚠️ app push only | No email to the assignee yet (web). |
| **Stripe webhook → mark paid** | ✅ but verify | End-to-end test a real payment → status flips + `payment_succeeded` event fires. |
| **Email deliverability** | verify | Smoke-test `send-invoice`/`send-staff-invite`/`send-quote`/`send-referral` actually deliver (templates, validation). |
| **JWT forwarding** | verify | `send-quote` / `delete-account` / `request-payout` / `create-connect-account` must validate the token, not a client-supplied id (WEB-10). |

---

## D. Dead / stubbed controls (agent-traced)

| Where | What | Note |
|---|---|---|
| `settings/notifications/page.tsx` | **"Notification settings coming soon"** placeholder | No controls yet — confirm acceptable for launch or hide the page. |
| `ProfileMenu` "Switch workspace" | disabled ("Single workspace") | Intentional — single-workspace limitation, clearly messaged. OK. |
| `InboxView` "No jobs yet" | disabled menu item | Legit empty state. OK. |
| `tools/page.tsx` `soon` flag + `ComingSoon.tsx` | infra exists, **unused** | No tool is marked "coming soon"; the component isn't mounted. Harmless. |

---

*Generated for WEB-246 from a 3-agent code trace (backend flows · dead controls · action→destination). The agent half is the maps above; the **founder** runs Section A on the live app. The one concrete code bug found (JobLinks chips → list pages) is flagged in B for a follow-up fix.*
