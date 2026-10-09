"use client";

import { useCallback, useEffect, useState, type ComponentType, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Briefcase,
  Calculator,
  Calendar,
  Camera,
  ChatCircleText,
  CheckCircle,
  Copy,
  CreditCard,
  DeviceMobile,
  Download,
  FileText,
  Folder,
  Mail,
  Mic,
  Search,
  Send,
  ShieldCheck,
  Tag,
  Upload,
  UserPlus,
  Users,
  Wallet,
  type LucideIcon,
} from "@/lib/icons";
import { CaptureHeroScene, SavedToJobScene } from "@/components/marketing/scenes/capture";
import { InboxToJobScene, JobRecordScene, PayPageScene, QuoteVoiceScene, TeamScheduleScene } from "@/components/marketing/scenes/job";
import { CustomerCardScene, DocumentsFiledScene, ProjectStagesScene } from "./intro-scenes";

/**
 * First-visit feature intros (founder, 9 Oct 2026, after Square's): the first time
 * someone opens an area of the app, a short page explains it before they start — a
 * picture, a headline, a sentence or two, two buttons, and a grey band of what it
 * does for them. The main button ("Open my jobs", …) puts it away for good on this
 * device; "Remind me later" hides it until the next visit. Help & resources → "How
 * this page works" brings it back.
 *
 * It sits over the page inside the canvas (the page loads underneath), on the
 * area's own page only (/dashboard/jobs, not a job). The demo shows them too, except
 * when the demo is embedded in the marketing site.
 */

type Benefit = { icon: LucideIcon; title: string; body: string };
type Intro = {
  key: string;
  path: string;
  scene: ComponentType;
  /** Taller pictures (the Capture hero) get a narrower frame. */
  narrow?: boolean;
  title: string;
  body: string;
  action: { label: string; href?: string };
  benefits: Benefit[];
};

const INTROS: Intro[] = [
  {
    key: "capture",
    path: "/dashboard/capture",
    scene: CaptureHeroScene,
    narrow: true,
    title: "Photograph the board. Get the certificate.",
    body: "Take photos of the consumer unit, the circuit chart and your test sheet, add your notes, and TradePals fills in the certificate. You check each part, and it's ready.",
    action: { label: "Start a certificate" },
    benefits: [
      { icon: Camera, title: "Photos in, certificate out", body: "Circuits, readings and supply details are read from your photos for you." },
      { icon: ChatCircleText, title: "Your notes count", body: "Shorthand like “4 kitchen sockets x8” fills the schedule. Defects become observations with a suggested code." },
      { icon: CheckCircle, title: "You stay in charge", body: "Every part is shown to you to confirm or fix before anything is saved." },
      { icon: Copy, title: "Start from last time", body: "Re-inspecting? Start from a previous certificate and only add what's changed." },
    ],
  },
  {
    key: "inbox",
    path: "/dashboard/inbox",
    scene: InboxToJobScene,
    title: "Every message about your work, in one place",
    body: "Customer messages, job notes, replies from your team and your email land here, each one tied to its job.",
    action: { label: "Open my inbox" },
    benefits: [
      { icon: Briefcase, title: "Linked to the job", body: "Open a message and the job it belongs to is one tap away." },
      { icon: Mail, title: "Your email too", body: "Connect Gmail and customer emails sit alongside everything else." },
      { icon: Users, title: "Your team's notes", body: "Notes and replies from your team show up as they happen." },
      { icon: Bell, title: "Nothing missed", body: "The bell shows what's unread, wherever you are in the app." },
    ],
  },
  {
    key: "schedule",
    path: "/dashboard/schedule",
    scene: TeamScheduleScene,
    title: "See who's where, and when",
    body: "Drag jobs onto a day or a time slot. Switch between day, week and month, and see one engineer or the whole team.",
    action: { label: "Open the schedule" },
    benefits: [
      { icon: Calendar, title: "Drag to book", body: "Unscheduled jobs wait at the side until you drop them onto a day." },
      { icon: Users, title: "Your whole team", body: "Each engineer has their own colour, so a busy week still reads at a glance." },
      { icon: Briefcase, title: "Straight to the job", body: "Open any booking to see the customer, the address and the notes." },
      { icon: DeviceMobile, title: "On your phone too", body: "The same schedule, a day at a time, wherever you are." },
    ],
  },
  {
    key: "jobs",
    path: "/dashboard/jobs",
    scene: JobRecordScene,
    title: "Every job, from first call to paid",
    body: "A job keeps the customer, the address, the quote, photos, certificates, notes and the invoice together. Move it along as the work happens.",
    action: { label: "Open my jobs" },
    benefits: [
      { icon: Briefcase, title: "One record per job", body: "Everything about the work in one place, nothing in a drawer." },
      { icon: CheckCircle, title: "Status at a glance", body: "New, quoted, scheduled, on site, invoiced: see where every job stands." },
      { icon: UserPlus, title: "Assign your team", body: "Give a job to an engineer and it lands on their schedule." },
      { icon: Wallet, title: "Get paid from the job", body: "Turn a finished job into an invoice in a couple of taps." },
    ],
  },
  {
    key: "projects",
    path: "/dashboard/projects",
    scene: ProjectStagesScene,
    title: "Big jobs, broken into stages",
    body: "A project groups the jobs, people and files for a bigger piece of work, like a rewire or a new build, so everyone works from the same plan.",
    action: { label: "Open my projects" },
    benefits: [
      { icon: Briefcase, title: "Jobs in one place", body: "Link each stage's job to the project and track them together." },
      { icon: Users, title: "Everyone involved", body: "Add your team and anyone else working on it." },
      { icon: ChatCircleText, title: "Comments everyone sees", body: "Talk it through on the project instead of in scattered texts." },
      { icon: Folder, title: "Files and links", body: "Drawings, specs and links, kept with the work." },
    ],
  },
  {
    key: "customers",
    path: "/dashboard/customers",
    scene: CustomerCardScene,
    title: "Everyone you work for, remembered",
    body: "Each customer keeps their contact details, addresses, past jobs, certificates and what they've spent, so you never have to ask twice.",
    action: { label: "Open my customers" },
    benefits: [
      { icon: Briefcase, title: "Their full history", body: "Every job, quote and invoice for them, newest first." },
      { icon: Tag, title: "Tags that fit", body: "Domestic, landlord, commercial: sort customers the way you work." },
      { icon: ShieldCheck, title: "Certificates on file", body: "See what you've certified for them and when." },
      { icon: FileText, title: "Their documents", body: "Everything you've sent them, ready to find again." },
    ],
  },
  {
    key: "tools",
    path: "/dashboard/tools",
    scene: QuoteVoiceScene,
    title: "Quotes, invoices, certificates and calculators",
    body: "Everything you need to price the work, certify it and get paid. Start one here, or from inside a job.",
    action: { label: "Open the tools" },
    benefits: [
      { icon: Mic, title: "Quote by voice", body: "Talk through the job and the priced lines fill in." },
      { icon: ShieldCheck, title: "Every certificate", body: "EICR, EIC, minor works and the specialist certificates, grouped by type." },
      { icon: CreditCard, title: "Invoices paid by card", body: "Customers pay on their phone; the money goes to your bank." },
      { icon: Calculator, title: "Calculators", body: "The sums you do on site, done for you." },
    ],
  },
  {
    key: "certificates",
    path: "/dashboard/certificates",
    scene: SavedToJobScene,
    title: "All your certificates, signed and ready",
    body: "Every EICR, EIC, minor works and specialist certificate you've made, with its outcome and date. Open one to check it, edit it or download the PDF.",
    action: { label: "Open my certificates" },
    benefits: [
      { icon: ShieldCheck, title: "Every type", body: "All ten certificate types, from EICR to fire alarm and EV charger." },
      { icon: Download, title: "PDF in one tap", body: "Download a print-ready certificate whenever you need it." },
      { icon: Briefcase, title: "Linked to the job", body: "Each certificate sits with its job and its customer." },
      { icon: Copy, title: "Start from a previous one", body: "Re-inspections begin from last time's details." },
    ],
  },
  {
    key: "documents",
    path: "/dashboard/documents",
    scene: DocumentsFiledScene,
    title: "Your paperwork, kept with the work",
    body: "Upload certificates, quotes, photos and anything else, sort them into folders and tags, and link each one to its job or customer.",
    action: { label: "Open my documents" },
    benefits: [
      { icon: Folder, title: "Folders and tags", body: "Organise files your way, and link them to the job or customer they belong to." },
      { icon: Search, title: "Easy to find", body: "Filter by type, folder or tag, or just search." },
      { icon: Download, title: "Preview and download", body: "Open a file to look, or download it to send on." },
      { icon: Upload, title: "Upload anything", body: "Add your own files, like drawings or supplier quotes." },
    ],
  },
  {
    key: "invoices",
    path: "/dashboard/invoices",
    scene: PayPageScene,
    title: "Send an invoice, get paid by card",
    body: "Create an invoice in a minute and send it to your customer. They pay by card on their phone, and the money goes to your bank.",
    action: { label: "Open my invoices" },
    benefits: [
      { icon: Wallet, title: "Paid faster", body: "A pay button on every invoice, so customers settle up on the spot." },
      { icon: CreditCard, title: "Card payments", body: "A 3.9% fee on card payments only. Cash and bank transfer cost nothing." },
      { icon: CheckCircle, title: "See what's paid", body: "Every invoice shows whether it's been paid, at a glance." },
      { icon: Briefcase, title: "From the job", body: "Start an invoice from a finished job and the details come with it." },
    ],
  },
  {
    key: "quotes",
    path: "/dashboard/quotes",
    scene: QuoteVoiceScene,
    title: "Quotes that win the work",
    body: "Talk through the job or type it, and TradePals drafts a priced quote with materials and labour. Email it to your customer from the job.",
    action: { label: "Open my quotes" },
    benefits: [
      { icon: Mic, title: "Say it, don't type it", body: "Describe the job and the materials and labour lines fill in." },
      { icon: Send, title: "Emailed from the job", body: "Send the quote to your customer without leaving the job." },
      { icon: Briefcase, title: "Kept with the job", body: "The quote sits on the job with everything else about the work." },
      { icon: CheckCircle, title: "See where each stands", body: "Draft, sent and accepted quotes, at a glance." },
    ],
  },
];

const SEEN = (k: string) => `tp.intro.${k}`;
const LATER = (k: string) => `tp.intro.later.${k}`;
export const SHOW_INTRO_EVENT = "tp:show-intro";

/** The intro for this page, if it has one. /demo mirrors /dashboard. */
export function introFor(pathname: string): Intro | null {
  const path = pathname.replace(/^\/demo(?=\/|$)/, "/dashboard").replace(/\/$/, "");
  return INTROS.find((i) => i.path === path) ?? null;
}

function read(store: "local" | "session", key: string): boolean {
  try {
    return (store === "local" ? window.localStorage : window.sessionStorage).getItem(key) === "1";
  } catch {
    return true; // storage blocked: don't keep showing it
  }
}
function write(store: "local" | "session", key: string) {
  try {
    (store === "local" ? window.localStorage : window.sessionStorage).setItem(key, "1");
  } catch {
    /* private mode: it just shows again next time */
  }
}

/** Wraps the page in the canvas; shows the area's intro over it on a first visit. */
export default function FeatureIntroGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const intro = introFor(pathname);
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!intro) return setShow(false);
    // The demo embedded in the marketing site (an iframe) stays as it was.
    const embedded = window.self !== window.top;
    setShow(!embedded && !read("local", SEEN(intro.key)) && !read("session", LATER(intro.key)));
  }, [intro]);

  // Help & resources → "How this page works".
  useEffect(() => {
    const on = () => intro && setShow(true);
    window.addEventListener(SHOW_INTRO_EVENT, on);
    return () => window.removeEventListener(SHOW_INTRO_EVENT, on);
  }, [intro]);

  const done = useCallback(() => {
    if (intro) write("local", SEEN(intro.key));
    setShow(false);
  }, [intro]);
  const later = useCallback(() => {
    if (intro) write("session", LATER(intro.key));
    setShow(false);
  }, [intro]);

  return (
    <>
      {children}
      {show && intro ? <IntroPage intro={intro} onDone={done} onLater={later} /> : null}
    </>
  );
}

function IntroPage({ intro, onDone, onLater }: { intro: Intro; onDone: () => void; onLater: () => void }) {
  const Picture = intro.scene;
  return (
    <section
      aria-label={`About ${intro.key}`}
      className="absolute inset-0 z-30 overflow-y-auto bg-paper motion-safe:animate-[fadeIn_160ms_ease-out]"
    >
      <div className="mx-auto flex max-w-[640px] flex-col items-center px-5 pb-10 pt-8 text-center sm:pt-12">
        {/* The picture stays light in either theme: it's an illustration. */}
        <div className={`force-light w-full overflow-hidden rounded-2xl bg-canvas text-left ${intro.narrow ? "max-w-[400px]" : "max-w-[540px]"}`}>
          <Picture />
        </div>
        <h1 className="mt-8 text-[20px] font-semibold tracking-[-0.01em] text-ink sm:text-[22px]">{intro.title}</h1>
        <p className="mt-2 max-w-[520px] text-[14px] leading-relaxed text-muted">{intro.body}</p>
        <div className="mt-6 flex flex-col-reverse items-stretch gap-2.5 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={onLater}
            className="h-11 rounded-full bg-ink/5 px-5 text-[14px] font-medium text-ink transition-colors hover:bg-ink/10"
          >
            Remind me later
          </button>
          {intro.action.href ? (
            <Link
              href={intro.action.href}
              onClick={onDone}
              className="flex h-11 items-center justify-center rounded-full bg-primary px-5 text-[14px] font-medium text-white transition-colors hover:bg-primary-hover"
            >
              {intro.action.label}
            </Link>
          ) : (
            <button
              type="button"
              onClick={onDone}
              className="h-11 rounded-full bg-primary px-5 text-[14px] font-medium text-white transition-colors hover:bg-primary-hover"
            >
              {intro.action.label}
            </button>
          )}
        </div>
      </div>

      {/* What it does for you: Square's grey band of four. */}
      <div className="bg-canvas px-5 py-10">
        <ul className="mx-auto grid max-w-[720px] gap-x-10 gap-y-8 sm:grid-cols-2">
          {intro.benefits.map(({ icon: Icon, title, body }) => (
            <li key={title} className="flex gap-3.5">
              <Icon size={22} weight="regular" className="mt-0.5 shrink-0 text-ink" />
              <div>
                <p className="text-[15px] font-semibold text-ink">{title}</p>
                <p className="mt-1 text-[13px] leading-relaxed text-muted">{body}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
