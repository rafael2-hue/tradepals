"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { resolveCustomerName, type JobCustomerFields } from "@/lib/job-customer";

type Result = {
  kind: "Job" | "Customer" | "Certificate";
  id: string;
  title: string;
  subtitle: string;
  href: string;
};

/**
 * Global search (WEB-91) — a compact icon button (next to the profile menu) that
 * opens a command-palette overlay. ⌘K / Ctrl-K opens it too. Queries the
 * account's jobs + certificates under the user's session (RLS-scoped).
 */
export default function GlobalSearch() {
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
    setLoading(true);
    const handle = setTimeout(async () => {
      const supabase = createClient();
      const safe = term.replace(/[%,()*\\:]/g, " ").trim();
      const jobsQuery = supabase.from("jobs").select("id, customer_name, source, quote, official_quote").limit(5);
      const contactsQuery = supabase.from("contacts").select("id, name, email, phone").limit(5);
      const [jobs, contacts, certs] = await Promise.all([
        safe
          ? jobsQuery.or(
              `customer_name.ilike.*${safe}*,quote->>customer_name.ilike.*${safe}*,official_quote->>customer_name.ilike.*${safe}*`,
            )
          : jobsQuery.ilike("customer_name", `%${term}%`),
        safe
          ? contactsQuery.or(`name.ilike.*${safe}*,email.ilike.*${safe}*,phone.ilike.*${safe}*`)
          : contactsQuery.ilike("name", `%${term}%`),
        supabase
          .from("eicr_certificates")
          .select("id, client_name, certificate_type, installation_address")
          .ilike("client_name", `%${term}%`)
          .limit(5),
      ]);

      const out: Result[] = [
        ...(jobs.data ?? []).map((j) => ({
          kind: "Job" as const,
          id: j.id as string,
          title: resolveCustomerName(j as unknown as JobCustomerFields, "Unnamed job"),
          subtitle: `${(j.source as string) ?? "job"} job`,
          href: `/dashboard/jobs/${j.id as string}`,
        })),
        ...(contacts.data ?? []).map((c) => ({
          kind: "Customer" as const,
          id: c.id as string,
          title: (c.name as string) || "Customer",
          subtitle: (c.email as string) || (c.phone as string) || "Customer",
          href: `/dashboard/customers/${encodeURIComponent("c:" + (c.id as string))}`,
        })),
        ...(certs.data ?? []).map((c) => ({
          kind: "Certificate" as const,
          id: c.id as string,
          title: (c.client_name as string) || "Certificate",
          subtitle:
            `${((c.certificate_type as string) ?? "cert").toUpperCase()}` +
            (c.installation_address ? ` · ${c.installation_address as string}` : ""),
          href: "/dashboard/certificates",
        })),
      ];
      setResults(out);
      setLoading(false);
    }, 250);
    return () => clearTimeout(handle);
  }, [q]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Search"
        title="Search (⌘K)"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-paper hover:text-ink"
      >
        <Search className="h-4 w-4" strokeWidth={2} />
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-ink/20 px-4 pt-[14vh] backdrop-blur-sm"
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
                placeholder="Search jobs, customers, certificates…"
                className="w-full bg-transparent text-[13px] text-ink outline-none placeholder:text-faint"
              />
            </div>

            {q.trim().length >= 2 ? (
              <div className="max-h-[50vh] overflow-y-auto">
                {results.length === 0 && !loading ? (
                  <p className="px-4 py-4 text-[13px] text-faint">No matches for “{q.trim()}”.</p>
                ) : (
                  results.map((r) => (
                    <button
                      key={`${r.kind}-${r.id}`}
                      onClick={() => {
                        setOpen(false);
                        router.push(r.href);
                      }}
                      className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-canvas"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-[13px] text-ink">{r.title}</span>
                        <span className="block truncate text-[12px] text-faint">{r.subtitle}</span>
                      </span>
                      <span className="shrink-0 rounded-full bg-canvas px-2 py-0.5 text-[11px] font-medium text-faint">
                        {r.kind}
                      </span>
                    </button>
                  ))
                )}
              </div>
            ) : (
              <p className="px-4 py-4 text-[13px] text-faint">Type to search jobs and certificates.</p>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
