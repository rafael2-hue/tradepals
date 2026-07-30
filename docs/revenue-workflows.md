# TradePals — the two revenue workflows

Written 2026-07-30. Stripe is on **live keys** and real invoice payments have completed.

Two engines. **A** pays cash now with no code. **B** is the platform, and every stream in it is a
different way to monetise the same job record.

---

## A · Training referrals — the affiliate engine

**The trade:** we send them students, they pay us per enrolment, and part of the deal is that they
advertise TradePals to their learners. We get commission *and* distribution from the same contract.

### The loop

```
Student searches "electrician course near me"
        ↓
  lands on tradepals.co/training           ← we own the page, we rank for it
        ↓
  picks a course · fills one short form
        ↓
  lead sent to the provider (tagged with our ref code)
        ↓
  provider enrols them          →  WE INVOICE THE PROVIDER
        ↓
  provider hands the learner a free TradePals account   ← the ad we negotiated
        ↓
  learner qualifies, starts trading, keeps the account
        ↓
                     feeds engine B
```

### Pricing to ask for

UK electrical courses run roughly £3,000–£8,000 for a full package. Standard education-affiliate
commission is 8–15% of course fee, or a flat fee per enrolled student.

| Model | Ask | Notes |
|---|---|---|
| **Per enrolment** | **£150–£400** flat | Simplest to agree, simplest to invoice. Start here |
| **Percentage** | 10% of course fee | More upside, more arguing, needs their numbers |
| **Per qualified lead** | £20–£40 | Fallback if they refuse enrolment-based. Lower value, faster to close |

Ask for **per enrolment at £250**, settle at £150. Two enrolments a month is £300–£500 with no
software involved.

### The advertising side of the barter

What we ask for in exchange, in descending order of value to us:

1. TradePals named in the course welcome pack / handbook as the software learners use
2. A tutor demo slot — 20 minutes in one class
3. Logo + link on their course page
4. Their learners get free accounts (costs us nothing — a student issues no invoices, so no fee)

Point 4 is the one that matters. It converts a commission cheque into a user base.

### What has to exist to run it

| Thing | Effort | Blocking? |
|---|---|---|
| A one-page provider agreement (commission, ref code, payment terms, ad placement) | half a day | **Yes** |
| `tradepals.co/training` — course list + one lead form | 1–2 days | No, see below |
| Ref-code tracking on the lead | in the form | No |
| Invoice the provider | **already built** — use TradePals | No |

**You do not need the page to start.** The page scales it. To earn the first commission you need one
provider agreement and one student, and both can be done by hand.

---

## B · The platform — five streams on one job record

Everything below monetises the same object: a job. That is the reason to build them together rather
than as five products.

### B1 · Invoice fee — live now

3.9% when an invoice is paid through the app (`src/lib/fees.ts:11`). Nothing on cash or bank transfer.
Destination charges settle to the electrician's bank minus the fee.

- **Status:** live, real payments taken
- **Revenue per firm:** a sole trader billing £80k/yr through the app ≈ **£3,120/yr**
- **The lever:** share of invoices actually routed through the app, not user count

### B2 · Subcontracting / lead passing — built, needs volume

A firm passes a job it cannot take; the receiver runs it; the sender earns a cut when the customer
pays. Code exists (`dashboard/network`, `lib/referrals.ts`).

- **Two fees on one job:** the 3.9% on the invoice **and** a platform cut of the referral commission
- **Requires:** enough firms in one region for a pass to find a taker. Local density, not national spread
- **Charge:** take a slice of the sender's commission rather than adding a new fee the customer sees

### B3 · Advertising — not built

Wholesalers, manufacturers, training providers and insurers all want to reach electricians at the
moment they are specifying or buying.

| Placement | Who pays | Why it converts |
|---|---|---|
| Sponsored slot in Parts price comparison | CEF, Screwfix, Edmundson | Buying intent, right now |
| Certificate footer / handover pack | test-gear brands, scheme bodies | Seen by the end customer too |
| Training tile in-app | the providers from engine A | Closes the loop |
| Job-type targeted (EV cert → charger brands) | manufacturers | Highest value, needs volume |

Ad revenue needs an audience. This is a **later** stream, but it is the reason to give the software
away free — and the reason engine A's contracts should include reciprocal advertising.

### B4 · Parts ordering — not built

Speak the materials → AI list → wholesaler price comparison → order → cost lands on the job.

Two ways to earn, and they are not exclusive:

- **Affiliate margin** from the wholesaler on order value (2–5% typical for trade referral)
- **Sponsored placement** in the comparison (that is B3)

This is the highest-revenue unbuilt feature, because it touches money the electrician already spends
every week. It is also the one that needs real supplier agreements, so treat it as a business-development
task, not a build task.

### B5 · Ad-free subscription — not built

Free tier carries ads. Pay a small monthly fee and they disappear.

- **Price:** £5–£9/mo. Deliberately low — it is not the main engine
- **Why it works with PAYG:** it does not gate a single feature, so it does not contradict "everything
  included for everyone". You are selling *quiet*, not access
- **Second-order effect:** a firm that pays to remove ads is a firm that will pay for other things.
  It identifies your best customers for free

---

## The order to build them

| # | Stream | Status | Revenue timing |
|---|---|---|---|
| 1 | Training referrals (A) | **needs one agreement** | this month |
| 2 | Invoice fee (B1) | **live** | as firms onboard |
| 3 | Subcontract cut (B2) | built, needs density | ~20 firms in one region |
| 4 | Parts affiliate (B4) | not built | needs supplier deals |
| 5 | Advertising (B3) | not built | needs an audience |
| 6 | Ad-free sub (B5) | not built | after ads exist |

Streams 3–6 all depend on users. Stream 1 does not. That is why it goes first.

---

## The single simplest way to get one student using the software

Not colleges. Colleges have gatekeepers, term dates and procurement, and the cycle is measured in
weeks. Here is the shortest path that exists today:

> **Ask the three electricians who already replied to you whether they have an apprentice.**

Why this is the shortest path:

- The conversation is already open. No new outreach, no cold approach
- Most working electricians with any staff have an apprentice or a mate's kid learning
- **The apprentice is usually the one doing the paperwork** — they are the natural first user, and the
  boss benefits from them using it
- It is one message into a live thread, and it gets you a student *and* keeps the firm in play

The message: *"Quick one — got an apprentice? I'll set them up free, they can do the certs on it and
you get the finished PDFs. Costs you nothing."*

That gets a student using the software this week. The college route is how you get twenty at a time,
and it is worth starting in parallel — but it is not the fast path to the first one.

### The parallel college ask, kept to one action

Email one college. Not a campaign, one. Subject: *"Free BS 7671 certificate software for your 2365
learners"*. Ask for a 20-minute slot with the electrical department. Everything else follows from
whether that gets a reply.
