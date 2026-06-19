"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { resolveCustomerName, type JobCustomerFields } from "@/lib/job-customer";

type Result = {
  kind: "Job" | "Certificate";
  id: string;
  title: string;
  subtitle: string;
  href: string;
};

/**
 * Global search across the account's own data (WEB-32 scaffold). Queries jobs +
 * certificates under the user's session (RLS scopes to their account). Detail
 * routes land on the section list for now; deep links arrive with WEB-33.
 */
export default function GlobalSearch() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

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
      // Match the app: a job's name can live in the quote JSON, not just the
      // top-level column (WEB-59) — so search both. Strip PostgREST or-filter
      // metacharacters from the term so it can't break out of the filter string.
      const safe = term.replace(/[%,()*\\:]/g, " ").trim();
      const jobsQuery = supabase
        .from("jobs")
        .select("id, customer_name, source, quote, official_quote")
        .limit(5);
      const [jobs, certs] = await Promise.all([
        safe
          ? jobsQuery.or(
              `customer_name.ilike.*${safe}*,quote->>customer_name.ilike.*${safe}*,official_quote->>customer_name.ilike.*${safe}*`,
            )
          : jobsQuery.ilike("customer_name", `%${term}%`),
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
          href: "/dashboard/jobs",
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
      setOpen(true);
    }, 250);
    return () => clearTimeout(handle);
  }, [q]);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  return (
    <div ref={boxRef} className="relative w-full max-w-md">
      <div className="flex items-center gap-2 rounded-full border border-line bg-canvas px-3.5 py-2 focus-within:border-brand-400 focus-within:bg-paper">
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin text-faint" />
        ) : (
          <Search className="h-4 w-4 text-faint" />
        )}
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => results.length && setOpen(true)}
          placeholder="Search jobs, certificates…"
          className="w-full bg-transparent text-[14px] text-ink outline-none placeholder:text-faint"
        />
      </div>

      {open && q.trim().length >= 2 ? (
        <div className="absolute z-50 mt-2 w-full overflow-hidden rounded-2xl border border-line bg-paper shadow-lift">
          {results.length === 0 && !loading ? (
            <p className="px-4 py-3 text-[14px] text-faint">No matches for “{q.trim()}”.</p>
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
                  <span className="block truncate text-[14px] text-ink">{r.title}</span>
                  <span className="block truncate text-[12px] text-faint">{r.subtitle}</span>
                </span>
                <span className="shrink-0 rounded-full bg-canvas px-2 py-0.5 text-[11px] font-medium text-faint">
                  {r.kind}
                </span>
              </button>
            ))
          )}
        </div>
      ) : null}
    </div>
  );
}
