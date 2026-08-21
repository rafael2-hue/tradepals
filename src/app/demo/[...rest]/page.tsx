import Link from "next/link";
import Page from "@/components/dashboard/Page";
import { Inbox } from "@/lib/icons";

export const dynamic = "force-dynamic";

/**
 * Demo dead-end (WEB-325): any app route without a demo mirror lands here,
 * inside the real shell, as a sign-up card — dead ends become CTAs. Reached
 * both by direct /demo/* paths and by the proxy remapping unauthenticated
 * /dashboard/* clicks from within the demo.
 */
const SECTIONS: Record<string, { label: string; pitch: string }> = {
  inbox: { label: "Inbox", pitch: "It brings email, job threads and project comments into one place." },
  projects: { label: "Projects", pitch: "Group jobs under one roof with members, comments and an activity feed." },
  documents: { label: "The document folder", pitch: "Every quote, invoice, certificate and PDF the firm produces, filed by job." },
  certificates: { label: "Certificates", pitch: "EICR, EIC, Minor Works and the specialist certs, filled by voice or typed." },
  quotes: { label: "The quote builder", pitch: "Build a priced quote by voice or by hand and send it from the job." },
  invoices: { label: "The invoice builder", pitch: "Invoice from the quote and take card payment on it." },
  settings: { label: "Settings", pitch: "Money, integrations, AI training and the rest of the admin tools." },
};

export default async function DemoCatchAll({ params }: { params: Promise<{ rest: string[] }> }) {
  const { rest } = await params;
  const section = SECTIONS[rest?.[0] ?? ""] ?? {
    label: "This part",
    pitch: "It works on your own jobs, customers and paperwork.",
  };

  return (
    <Page breadcrumb={[{ label: "Demo" }, { label: section.label }]} title={section.label}>
      <div className="flex h-full items-center justify-center">
        <div className="max-w-md rounded-lg border border-line bg-paper p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-canvas text-ink">
            <Inbox className="h-5 w-5" />
          </div>
          <p className="text-[15px] font-semibold text-ink">{section.label} is in the full app</p>
          <p className="mt-2 text-[13px] leading-relaxed text-muted">
            {/* ⚠️ No plans or tiers exist (WEB-326, PAYG pivot) — never write "free
                tier" or "free plan" here. The fee is 3.9% on invoices paid through
                the app, and nothing on cash or bank transfer. */}
            Everything you&apos;ve clicked so far is the real TradePals. {section.label} needs an
            account. {section.pitch} Free to use, your whole team included — 3.9% only when an
            invoice is paid through the app.
          </p>
          <div className="mt-5 flex items-center justify-center gap-4">
            <a
              href="/signup"
              target="_top"
              className="rounded-lg bg-ink px-4 py-2 text-[13px] font-medium text-paper"
            >
              Get started free
            </a>
            <Link href="/demo/jobs" className="text-[13px] font-medium text-muted hover:text-ink">
              Back to the demo
            </Link>
          </div>
        </div>
      </div>
    </Page>
  );
}
