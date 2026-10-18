import type { Metadata } from "next";
import Link from "next/link";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import Faq from "@/components/landing/Faq";
import FeatureTabs, { type Feature } from "@/components/landing/FeatureTabs";
import {
  AccountShot,
  CheckShot,
  ConfirmShot,
  HeroShot,
  KeyedShot,
  LabourShot,
  LicenceShot,
  MatchShot,
  NoOrderingShot,
  PaidOnlyShot,
  PricesShot,
  ReadyShot,
  RouteShot,
  SpendShot,
  TraceShot,
} from "@/components/landing/visuals";
import { ArrowRight, Calendar, Play, Upload } from "@/components/icons";
import { BUTTON } from "@/components/ui";
import { PRODUCT_NAME } from "@/lib/brand";

/**
 * The page leads land on from a cold email. Its structure, the length of each block and
 * what each block is for follow gmail.com's landing page, at the founder's request (18 Oct
 * 2026): hero, the flagship feature, trust, getting more done, the other side's
 * experience, two badges, three short blurbs, the bigger offering, FAQ, help, a closing
 * call to action, and a sticky button bar on phones. Every path ends at "Book a demo".
 */

export const metadata: Metadata = {
  title: { absolute: `${PRODUCT_NAME}: automatic orders for trade wholesalers` },
};

// Gemini in Gmail → the flagship: paid invoices become matched orders.
const FLAGSHIP: Feature[] = [
  {
    title: "Every line matched to your products",
    body: "“2.5mm T&E 100m” becomes your code TE25-100 at your trade price. Sizes, colours and trade shorthand are all understood.",
    visual: <MatchShot />,
  },
  {
    title: "Labour and call-outs left out",
    body: "Only the materials become the order. Labour, call-outs, certificates and skip hire stay on the contractor's invoice.",
    visual: <LabourShot />,
  },
  {
    title: "Sent to the contractor's own branch",
    body: "Each order goes to the branch the contractor uses, with a collection time based on when that branch is open.",
    visual: <RouteShot />,
  },
];

// Secure, private and in control → accurate, traceable and in your control.
const CONTROL: Feature[] = [
  {
    title: "Nothing goes into an order on a guess",
    body: "If a line could be more than one product, it's flagged for your branch to confirm. Only certain matches are ordered.",
    visual: <CheckShot />,
  },
  { title: "Only paid invoices become orders", body: "An unpaid or draft invoice never reaches your branch. Orders start the moment the customer has paid.", visual: <PaidOnlyShot /> },
  {
    title: "Every order is traceable",
    body: "Each order carries the contractor's account and their invoice number, so your team and theirs can always find it.",
    visual: <TraceShot />,
  },
  {
    title: "Your prices, your terms",
    body: "Orders use your trade prices and go on the contractor's account, exactly as they would at the counter.",
    visual: <PricesShot />,
  },
];

// Get more done with Gmail → win more of every job.
const WIN: Feature[] = [
  {
    title: "Capture the spend before it goes elsewhere",
    body: "The order is placed with you the moment the customer pays, before the contractor has a chance to shop around.",
    visual: <SpendShot />,
  },
  { title: "Ready before they walk in", body: "Materials are put aside at the branch, so contractors collect and go instead of waiting at the counter.", visual: <ReadyShot /> },
  {
    title: "No more orders to type up",
    body: "Orders arrive with your codes, quantities and prices, not as calls, emails or WhatsApps for the counter to key in.",
    visual: <KeyedShot />,
  },
];

// Gmail is better on the app → easier for your contractors.
const CONTRACTORS: Feature[] = [
  {
    title: "Confirmed the moment it's ordered",
    body: "Their invoicing software gets the confirmation straight back, with the branch and the time it's ready to collect.",
    visual: <ConfirmShot />,
  },
  { title: "No ordering to remember", body: "The order is placed when their customer pays, so there's nothing to phone through or chase.", visual: <NoOrderingShot /> },
  { title: "Their usual account and prices", body: "Everything goes on their existing trade account, at the prices they already get from you.", visual: <AccountShot /> },
];

// Works with other tools / offline / any device → systems, price files, branches.
const BLURBS = [
  { title: "Works with your systems", body: "Orders reach your trade account system by API and webhook, connected with your team during setup." },
  { title: "Any price file, any layout", body: "Excel, CSV or PDF, however it's laid out. Your whole catalogue is loaded in minutes." },
  { title: "Every branch in your network", body: "Orders go to whichever branch the contractor uses, across your whole network, under one licence." },
];

const FAQ = [
  {
    q: "How do orders reach our branches?",
    a: "As part of setup, we connect Orderly to your trade account system, so orders arrive where your team already works. Each order carries the contractor's account, the branch and their invoice number.",
  },
  {
    q: "How do you get our products into Orderly?",
    a: "Send us the price file you already have, in Excel, CSV or PDF, however it's laid out. We load it in minutes, and nobody re-types a thing.",
  },
  {
    q: "What happens when a line doesn't match a product?",
    a: "It's flagged for your branch to confirm, so nothing is guessed. Labour, call-outs and certificates are left out automatically.",
  },
  {
    q: "What if we have lots of branches?",
    a: "One licence covers every branch in your network, and each order goes to the contractor's own branch. We'll talk through setup and pricing on a 15-minute call.",
  },
];

function Section({ title, intro, children, tight = false }: { title: string; intro?: string; children: React.ReactNode; tight?: boolean }) {
  return (
    <section className={tight ? "py-14" : "py-16 sm:py-24"}>
      <h2 className="mx-auto max-w-3xl text-center text-[28px] font-semibold leading-tight tracking-tight sm:text-[36px]">{title}</h2>
      {intro ? <p className="mx-auto mt-4 max-w-2xl text-center text-[16px] leading-relaxed text-muted">{intro}</p> : null}
      {children}
    </section>
  );
}

export default function Home() {
  return (
    <div className="pb-20 lg:pb-0">
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl px-4 sm:px-6">
        {/* Hero: what it is and who it's for, one sentence, then the main action. */}
        <section className="pt-14 text-center sm:pt-20">
          <h1 className="mx-auto max-w-3xl text-[38px] font-semibold leading-[1.06] tracking-tight sm:text-[56px]">Automatic orders for trade wholesalers</h1>
          <p className="mx-auto mt-5 max-w-xl text-[17px] leading-relaxed text-muted">
            Simple, accurate and hands-free: every paid contractor invoice becomes an order at your branch, ready to collect.
          </p>
          <div className="mt-8 flex flex-col items-center gap-3">
            <Link href="/book" className={`${BUTTON.primary} h-12 px-6 text-[15px]`}>
              <Calendar className="h-4 w-4" /> Book a demo
            </Link>
            <Link href="/demo" className="text-[14px] font-medium text-ink underline-offset-4 hover:underline">
              See it work
            </Link>
          </div>
          <div className="mt-12 text-left">
            <HeroShot />
          </div>
        </section>

        <Section
          title="Invoices in, orders out"
          intro="With Orderly, every paid invoice from a contractor's job becomes a ready-to-pick order at your branch. Each line is matched to your own product codes and trade prices, so nobody re-types a thing."
        >
          <FeatureTabs id="flagship" items={FLAGSHIP} />
        </Section>

        <Section title="Orders that are accurate, traceable and in your control">
          <FeatureTabs id="control" items={CONTROL} />
        </Section>

        <Section title="Win more of every job">
          <FeatureTabs id="win" items={WIN} />
        </Section>

        <Section title="Easier for your contractors">
          <FeatureTabs id="contractors" items={CONTRACTORS} />
        </Section>

        {/* Gmail's app-store badges: the two ways to get started. */}
        <Section title="Bring Orderly to your branch network" tight>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Badge href="/new" icon={<Upload className="h-6 w-6" />} over="Start with" label="Your price file" />
            <Badge href="/demo" icon={<Play className="h-6 w-6" />} over="Watch it" label="Route an order" />
          </div>
        </Section>

        <section className="grid gap-10 py-14 sm:grid-cols-3">
          {BLURBS.map((b) => (
            <div key={b.title}>
              <h3 className="text-[17px] font-semibold">{b.title}</h3>
              <p className="mt-2 text-[14.5px] leading-relaxed text-muted">{b.body}</p>
            </div>
          ))}
        </section>

        {/* Gmail is part of Google Workspace → the licence your whole network is on. */}
        <section className="grid items-center gap-10 py-16 sm:py-24 lg:grid-cols-2 lg:gap-14">
          <div>
            <h2 className="text-[28px] font-semibold leading-tight tracking-tight sm:text-[36px]">One licence for your whole network</h2>
            <p className="mt-4 text-[17px] leading-relaxed">Every branch, every contractor and every paid invoice, under one agreement.</p>
            <p className="mt-4 text-[14.5px] leading-relaxed text-muted">
              Orderly is licensed per wholesaler network. A one-off setup connects it to your trade account system and loads your catalogue. An annual licence then
              covers every branch, with a small fee per order routed beyond the volume your licence includes.
            </p>
            <Link href="/book" className="mt-5 inline-flex items-center gap-1.5 text-[14px] font-medium text-ink underline-offset-4 hover:underline">
              Talk to us about pricing <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <LicenceShot />
        </section>

        <Section title="Find the answers you need">
          <Faq items={FAQ} />
        </Section>

        {/* Gmail's "Need more help?" box → try it yourself first. */}
        <section className="pb-16">
          <div className="mx-auto max-w-3xl rounded-2xl border border-line px-6 py-8 sm:px-10">
            <h3 className="text-[20px] font-semibold tracking-tight">Want to try it first?</h3>
            <p className="mt-2 text-[14.5px] leading-relaxed text-muted">Load your own price file and run a paid invoice through it. No sign-up needed.</p>
            <Link href="/new" className={`${BUTTON.utility} mt-5 -ml-1 border border-line`}>
              Try it with your price file
            </Link>
          </div>
        </section>

        {/* The close. */}
        <section className="py-16 text-center sm:py-24">
          <h2 className="text-[34px] font-semibold leading-tight tracking-tight sm:text-[48px]">Make every paid job yours.</h2>
          <p className="mt-3 text-[17px] text-muted">Get started with a 15-minute demo.</p>
          <div className="mt-8 flex flex-col items-center gap-3">
            <Link href="/book" className={`${BUTTON.primary} h-12 px-6 text-[15px]`}>
              <Calendar className="h-4 w-4" /> Book a demo
            </Link>
            <Link href="/demo" className="text-[14px] font-medium text-ink underline-offset-4 hover:underline">
              See it work
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />

      {/* Gmail keeps "Sign in" and "Create an account" pinned to the bottom of a phone. */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-paper/95 px-4 py-3 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-md items-center gap-3">
          <Link href="/demo" className={`${BUTTON.utility} h-11 flex-1 text-[14px]`}>
            See it work
          </Link>
          <Link href="/book" className={`${BUTTON.primary} h-11 flex-1 text-[14px]`}>
            Book a demo
          </Link>
        </div>
      </div>
    </div>
  );
}

function Badge({ href, icon, over, label }: { href: string; icon: React.ReactNode; over: string; label: string }) {
  return (
    <Link href={href} className="flex h-14 min-w-[200px] items-center gap-3 rounded-xl bg-ink px-4 text-left text-paper transition-opacity hover:opacity-90">
      {icon}
      <span>
        <span className="block text-[11px] leading-tight text-paper/70">{over}</span>
        <span className="block text-[16px] font-semibold leading-tight">{label}</span>
      </span>
    </Link>
  );
}
