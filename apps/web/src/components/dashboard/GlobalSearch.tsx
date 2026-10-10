"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  Search,
  Loader2,
  Toolbox,
  Contact,
  ShieldCheck,
  FileText,
  Receipt,
  FlaskConical,
  Pencil,
  ScanLine,
  Bell,
  Sun,
  Plug,
  Warning,
  Calculator,
  Settings,
  type LucideIcon,
} from "@/lib/icons";
import { NAV_ICON } from "@/lib/nav";
import { createClient } from "@/lib/supabase/client";
import { resolveCustomerName, type JobCustomerFields } from "@/lib/job-customer";

type Result = {
  kind: "Job" | "Customer" | "Certificate" | "Tool" | "Page";
  id: string;
  title: string;
  subtitle: string;
  href: string;
  icon: LucideIcon;
};

/**
 * Global command palette (WEB-91 / WEB-149) — ⌘K / Ctrl-K or the search button.
 * Centered overlay, dark scrim, live as-you-type. Searches the account's jobs,
 * customers (name · email · phone · address · notes), certificates + addresses,
 * and offers navigation commands (Settings, Integrations, Money, …). RLS-scoped.
 */
const COMMANDS: { label: string; href: string; keywords: string }[] = [
  { label: "Capture", href: "/dashboard/capture", keywords: "capture new certificate photo board start" },
  { label: "Inbox", href: "/dashboard/inbox", keywords: "inbox messages" },
  { label: "Schedule", href: "/dashboard/schedule", keywords: "schedule calendar dispatch" },
  { label: "Jobs", href: "/dashboard/jobs", keywords: "jobs leads pipeline" },
  { label: "Projects", href: "/dashboard/projects", keywords: "projects sites builds" },
  { label: "Customers", href: "/dashboard/customers", keywords: "customers contacts clients people" },
  { label: "More tools", href: "/dashboard/tools", keywords: "more tools quote invoice certificate test calculators" },
  // Off the sidebar since 9 Oct 2026, so search keeps the full list one step away.
  { label: "Your certificates", href: "/dashboard/certificates", keywords: "certificates certs list all my certificates" },
  { label: "Money & payouts", href: "/dashboard/money", keywords: "money payouts cash out bank stripe payments" },
  { label: "Reporting", href: "/dashboard/reporting", keywords: "reporting reports analytics revenue stats" },
  { label: "Team", href: "/dashboard/team", keywords: "team staff members seats roles" },
  { label: "AI training", href: "/dashboard/ai-training", keywords: "ai training pricing rules assistant" },
  { label: "Integrations", href: "/dashboard/integrations", keywords: "integrations xero quickbooks freeagent connections accounting" },
  { label: "Network / Referrals", href: "/dashboard/network", keywords: "network referrals pass leads" },
  { label: "Settings", href: "/dashboard/settings", keywords: "settings preferences account appearance theme dark light logo branding" },
];

/**
 * Tools index (WEB-301) — the electrician toolbox is searchable, so "EICR", "RAMS",
 * "invoice" etc. jump straight to the tool. Keep in sync with the Tools catalogue
 * (WEB-296). `soon` items aren't built yet, so they route to the catalogue.
 */
const TOOLS: { label: string; href: string; keywords: string; icon: LucideIcon; soon?: boolean }[] = [
  { label: "Quote", href: "/dashboard/quotes/new", keywords: "quote estimate price proposal", icon: FileText },
  { label: "Invoice", href: "/dashboard/invoices/new", keywords: "invoice bill payment pay get paid", icon: Receipt },
  { label: "EICR", href: "/dashboard/capture?type=eicr", keywords: "eicr electrical installation condition report certificate inspection periodic", icon: ShieldCheck },
  { label: "EIC", href: "/dashboard/capture?type=eic", keywords: "eic electrical installation certificate new work", icon: ShieldCheck },
  { label: "Minor Works", href: "/dashboard/capture?type=meiwc", keywords: "minor works meiwc certificate single circuit", icon: ShieldCheck },
  { label: "Schedule of Test Results", href: "/dashboard/tools/tests", keywords: "test schedule of test results testing form", icon: FlaskConical },
  { label: "PDF editor", href: "/dashboard/pdf-editor", keywords: "pdf editor fill sign date document", icon: Pencil },
  { label: "Cable size calculator", href: "/dashboard/tools/calculators#cable-size", keywords: "cable size csa current carrying capacity calculator", icon: Calculator },
  { label: "Voltage drop calculator", href: "/dashboard/tools/calculators#voltage-drop", keywords: "voltage drop mv/a/m calculator", icon: Calculator },
  { label: "Max Zs calculator", href: "/dashboard/tools/calculators#max-zs", keywords: "max zs earth loop impedance calculator disconnection", icon: Calculator },
  { label: "Adiabatic calculator", href: "/dashboard/tools/calculators#adiabatic", keywords: "adiabatic cpc minimum csa fault calculator", icon: Calculator },
  { label: "Conduit & trunking fill", href: "/dashboard/tools/calculators#conduit-fill", keywords: "conduit trunking fill space factor calculator", icon: Calculator },
  { label: "Load / diversity calculator", href: "/dashboard/tools/calculators#load-diversity", keywords: "load diversity maximum demand calculator", icon: Calculator },
  { label: "R1+R2 calculator", href: "/dashboard/tools/calculators#r1-r2", keywords: "r1 r2 continuity expected resistance calculator", icon: Calculator },
  { label: "RCD disconnection time", href: "/dashboard/tools/calculators#rcd-time", keywords: "rcd disconnection trip time calculator", icon: Calculator },
  { label: "Lighting calculator", href: "/dashboard/tools/calculators#lighting", keywords: "lighting lux lumen method calculator luminaires", icon: Calculator },
  { label: "PAT testing", href: "/dashboard/capture?type=pat", keywords: "pat testing portable appliance certificate", icon: ScanLine },
  { label: "Fire alarm (BS 5839)", href: "/dashboard/capture?type=fire_alarm", keywords: "fire alarm bs 5839 detection certificate", icon: Bell },
  { label: "Emergency lighting (BS 5266)", href: "/dashboard/capture?type=emergency_lighting", keywords: "emergency lighting bs 5266 certificate", icon: Sun },
  { label: "EV charger", href: "/dashboard/capture?type=ev_charger", keywords: "ev charger electric vehicle charge point certificate", icon: Plug },
  { label: "RAMS", href: "/dashboard/tools/rams", keywords: "rams risk assessment method statement compliance", icon: Warning },
];

/** `large`: the phone menu's 24px icon button (MobileTabBar). `field`: the sidebar's
 *  search box (Square-style, 9 Oct 2026) — looks like a field, opens the same search. */
export default function GlobalSearch({ large = false, field = false }: { large?: boolean; field?: boolean } = {}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // ⌘K / Ctrl-K to open, Esc to close.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (open) {
      const t = setTimeout(() => inputRef.current?.focus(), 30);
      return () => clearTimeout(t);
    }
    setQ("");
    setResults([]);
  }, [open]);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }
    const lc = term.toLowerCase();
    // WEB-301 — token-wise matching: every word of the query must appear in
    // the label+keywords blob, so "cable calc" finds "Cable size calculator"
    // (contiguous-substring matching missed multi-word queries).
    const words = lc.split(/\s+/).filter(Boolean);
    const matches = (label: string, keywords: string) => {
      const blob = `${label.toLowerCase()} ${keywords}`;
      return words.every((w) => blob.includes(w));
    };
    const pages: Result[] = COMMANDS.filter((c) => matches(c.label, c.keywords)).map((c) => ({
      kind: "Page" as const,
      id: c.href,
      title: c.label,
      subtitle: "Go to page",
      href: c.href,
      icon: NAV_ICON[c.href] ?? Settings,
    }));
    const tools: Result[] = TOOLS.filter((t) => matches(t.label, t.keywords)).map((t) => ({
      kind: "Tool" as const,
      id: t.label,
      title: t.label,
      subtitle: t.soon ? "Coming soon" : "Open tool",
      href: t.href,
      icon: t.icon,
    }));

    // WEB-301 — tools + pages are local: commit them immediately so they show
    // instantly and can never be taken down by a failed/slow DB fetch (the old
    // code only setResults after the awaited queries — one rejection and
    // tools/pages vanished with the spinner stuck).
    setResults([...tools, ...pages]);
    setLoading(true);
    const handle = setTimeout(async () => {
      try {
        const supabase = createClient();
        const safe = term.replace(/[%,()*\\:]/g, " ").trim();
        const like = `*${safe}*`;
      const jobsQuery = supabase.from("jobs").select("id, customer_name, source, quote, official_quote").limit(6);
      const contactsQuery = supabase.from("contacts").select("id, name, email, phone, address").limit(6);
      const [jobs, contacts, certs] = await Promise.all([
        safe
          ? jobsQuery.or(
              [
                `customer_name.ilike.${like}`,
                `quote->>customer_name.ilike.${like}`,
                `official_quote->>customer_name.ilike.${like}`,
                `quote->>customer_address.ilike.${like}`,
                `official_quote->>customer_address.ilike.${like}`,
              ].join(","),
            )
          : jobsQuery.ilike("customer_name", `%${term}%`),
        safe
          ? contactsQuery.or(
              [`name.ilike.${like}`, `email.ilike.${like}`, `phone.ilike.${like}`, `address.ilike.${like}`, `notes.ilike.${like}`].join(","),
            )
          : contactsQuery.ilike("name", `%${term}%`),
        safe
          ? supabase
              .from("eicr_certificates")
              .select("id, client_name, certificate_type, installation_address")
              .or([`client_name.ilike.${like}`, `installation_address.ilike.${like}`, `certificate_type.ilike.${like}`].join(","))
              .limit(6)
          : supabase
              .from("eicr_certificates")
              .select("id, client_name, certificate_type, installation_address")
              .ilike("client_name", `%${term}%`)
              .limit(6),
      ]);

      const data: Result[] = [
        ...(jobs.data ?? []).map((j) => ({
          kind: "Job" as const,
          id: j.id as string,
          title: resolveCustomerName(j as unknown as JobCustomerFields, "Unnamed job"),
          subtitle: `${(j.source as string) ?? "job"} job`,
          href: `/dashboard/jobs/${j.id as string}`,
          icon: Toolbox,
        })),
        ...(contacts.data ?? []).map((c) => ({
          kind: "Customer" as const,
          id: c.id as string,
          title: (c.name as string) || "Customer",
          subtitle: (c.email as string) || (c.phone as string) || (c.address as string) || "Customer",
          href: `/dashboard/customers/${encodeURIComponent("c:" + (c.id as string))}`,
          icon: Contact,
        })),
        ...(certs.data ?? []).map((c) => ({
          kind: "Certificate" as const,
          id: c.id as string,
          title: (c.client_name as string) || "Certificate",
          subtitle:
            `${((c.certificate_type as string) ?? "cert").toUpperCase()}` +
            (c.installation_address ? ` · ${c.installation_address as string}` : ""),
          href: "/dashboard/certificates",
          icon: ShieldCheck,
        })),
      ];

        setResults([...data, ...tools, ...pages]);
      } catch {
        // DB search failed (expired session / network blip) — the local tool
        // + page results committed above stay on screen instead of vanishing.
      } finally {
        setLoading(false);
      }
    }, 220);
    return () => clearTimeout(handle);
  }, [q]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Search"
        title={field ? undefined : "Search (⌘K)"}
        className={
          field
            ? "flex h-10 w-full items-center gap-2.5 rounded-full border border-line px-3.5 text-left text-[14px] text-muted transition-colors hover:bg-paper"
            : large
              ? "flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-ink hover:bg-canvas"
              : "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink transition-colors hover:bg-paper"
        }
      >
        {field ? (
          <>
            <Search size={18} weight="regular" className="shrink-0 text-ink" />
            <span className="flex-1">Search</span>
            <span className="text-[12px] text-faint">⌘K</span>
          </>
        ) : large ? (
          <Search size={24} weight="regular" />
        ) : (
          <Search size={18} weight="regular" />
        )}
      </button>

      {open
        ? createPortal(
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-line bg-paper shadow-lift"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 border-b border-line px-4 py-3">
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin text-faint" />
              ) : (
                <Search className="h-4 w-4 text-faint" />
              )}
              <input
                ref={inputRef}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search jobs, customers, certs, tools, pages…"
                className="w-full bg-transparent text-[13px] text-ink outline-none placeholder:text-faint"
              />
            </div>

            {q.trim().length >= 2 ? (
              <div className="max-h-[55vh] overflow-y-auto">
                {results.length === 0 && !loading ? (
                  <p className="px-4 py-4 text-[13px] text-faint">No matches for “{q.trim()}”.</p>
                ) : (
                  results.map((r) => {
                    const Icon = r.icon;
                    return (
                      <button
                        key={`${r.kind}-${r.id}`}
                        onClick={() => {
                          setOpen(false);
                          router.push(r.href);
                        }}
                        className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-canvas"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-canvas text-muted">
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] text-ink">{r.title}</span>
                          <span className="block truncate text-[12px] text-faint">{r.subtitle}</span>
                        </span>
                        <span className="shrink-0 rounded-full bg-canvas px-2 py-0.5 text-[11px] font-medium text-faint">
                          {r.kind}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            ) : (
              <p className="px-4 py-4 text-[13px] text-faint">
                Search everything — jobs, customers, certificates, addresses, and pages.
              </p>
            )}
          </div>
        </div>,
            document.body,
          )
        : null}
    </>
  );
}
