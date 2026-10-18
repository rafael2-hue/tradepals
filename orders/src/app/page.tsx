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
    title: "Each item matched to your products",
    body: "If the invoice says “2.5mm T&E 100m”, the order says your code TE25-100 at your price. It understands sizes, colours and trade shorthand.",
    visual: <MatchShot />,
  },
  {
    title: "Labour left off",
    body: "Only the materials go on the order. Labour, call-out fees, certificates and skip hire stay on the invoice.",
    visual: <LabourShot />,
  },
  {
    title: "Sent to the right branch",
    body: "Each order goes to the branch your customer normally uses, with a time it'll be ready based on when that branch is open.",
    visual: <RouteShot />,
  },
];

// Secure, private and in control → orders you can trust.
const CONTROL: Feature[] = [
  {
    title: "Nothing is guessed",
    body: "If an item could be more than one product, your branch is asked to check it. Only clear matches go on the order.",
    visual: <CheckShot />,
  },
  { title: "Only paid invoices", body: "An invoice that hasn't been paid never reaches your branch. The order is sent the moment it's paid.", visual: <PaidOnlyShot /> },
  {
    title: "Every order is easy to find",
    body: "Each order shows your customer's account number and their invoice number, so you can always look it up.",
    visual: <TraceShot />,
  },
  {
    title: "Your prices, as normal",
    body: "Orders use your normal trade prices and go on your customer's account, just like at the counter.",
    visual: <PricesShot />,
  },
];

// Get more done with Gmail → more of your customers' business.
const WIN: Feature[] = [
  {
    title: "Get the order before they shop around",
    body: "The order comes to you the moment the job is paid for, before your customer has a chance to buy elsewhere.",
    visual: <SpendShot />,
  },
  { title: "Ready before they arrive", body: "The materials are put aside at the branch, so your customer can collect and go, with no waiting at the counter.", visual: <ReadyShot /> },
  {
    title: "No more typing up orders",
    body: "Orders arrive with your codes, quantities and prices already filled in. No more phone calls, emails or WhatsApps to type up.",
    visual: <KeyedShot />,
  },
];

// Gmail is better on the app → easier for your customers too.
const CONTRACTORS: Feature[] = [
  {
    title: "They know when it's ready",
    body: "As soon as the order is placed, their invoicing app shows which branch has it and when they can collect.",
    visual: <ConfirmShot />,
  },
  { title: "Nothing to remember", body: "The order is placed when their customer pays, so there's nothing to phone through or chase.", visual: <NoOrderingShot /> },
  { title: "Same account, same prices", body: "Everything goes on the account they already have with you, at the prices they already pay.", visual: <AccountShot /> },
];

// Works with other tools / offline / any device → your systems, your price list, your branches.
const BLURBS = [
  { title: "Works with your systems", body: "We connect Orderly to the system you already use for orders, so orders show up where your staff already look." },
  { title: "Any price list", body: "Spreadsheet or PDF, whatever it looks like. We load your whole price list in minutes." },
  { title: "All your branches", body: "Each order goes to whichever branch your customer uses. One licence covers them all." },
];

const FAQ = [
  {
    q: "How do orders get to our branches?",
    a: "When we set you up, we connect Orderly to the system your branches already use for orders. Each order shows the customer's account, the branch and their invoice number.",
  },
  {
    q: "How do you get our products into Orderly?",
    a: "Send us your price list as a spreadsheet or PDF, whatever it looks like. We load it in minutes, so nobody has to type it in.",
  },
  {
    q: "What if an item on an invoice doesn't match anything?",
    a: "We don't guess. Your branch is asked to check it. Labour, call-outs and certificates are left off the order automatically.",
  },
  {
    q: "What if we have lots of branches?",
    a: "One licence covers all of them, and each order goes to the customer's own branch. We'll go through set-up and price on a 15-minute call.",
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
            When your trade customers get paid for a job, the materials are ordered from your branch, ready to collect.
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
          title="Paid invoices turn into orders"
          intro="When an electrician's customer pays their invoice, Orderly reads the materials on it and sends them to your branch as an order, with your own product codes and prices. Nobody has to type anything."
        >
          <FeatureTabs id="flagship" items={FLAGSHIP} />
        </Section>

        <Section title="Orders you can trust">
          <FeatureTabs id="control" items={CONTROL} />
        </Section>

        <Section title="Get more of your customers' business">
          <FeatureTabs id="win" items={WIN} />
        </Section>

        <Section title="Easier for your customers too">
          <FeatureTabs id="contractors" items={CONTRACTORS} />
        </Section>

        {/* Gmail's app-store badges: the two ways to get started. */}
        <Section title="See Orderly for yourself" tight>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Badge href="/new" icon={<Upload className="h-6 w-6" />} over="Upload" label="Your price list" />
            <Badge href="/demo" icon={<Play className="h-6 w-6" />} over="Watch" label="The 2-minute demo" />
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

        {/* Gmail is part of Google Workspace → one licence for all your branches. */}
        <section className="grid items-center gap-10 py-16 sm:py-24 lg:grid-cols-2 lg:gap-14">
          <div>
            <h2 className="text-[28px] font-semibold leading-tight tracking-tight sm:text-[36px]">One deal for all your branches</h2>
            <p className="mt-4 text-[17px] leading-relaxed">All your branches, customers and paid invoices, under one agreement.</p>
            <p className="mt-4 text-[14.5px] leading-relaxed text-muted">
              You pay once to get set up: we connect Orderly to your systems and load your price list. After that, a yearly fee covers all your branches, plus a
              small charge for each order if you go over the number included.
            </p>
            <Link href="/book" className="mt-5 inline-flex items-center gap-1.5 text-[14px] font-medium text-ink underline-offset-4 hover:underline">
              Ask us about pricing <ArrowRight className="h-4 w-4" />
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
            <p className="mt-2 text-[14.5px] leading-relaxed text-muted">Upload your price list and see the order a paid invoice would create. No sign-up needed.</p>
            <Link href="/new" className={`${BUTTON.utility} mt-5 -ml-1 border border-line`}>
              Try it with your price list
            </Link>
          </div>
        </section>

        {/* The close. */}
        <section className="py-16 text-center sm:py-24">
          <h2 className="text-[34px] font-semibold leading-tight tracking-tight sm:text-[48px]">Get the order, every time.</h2>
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
