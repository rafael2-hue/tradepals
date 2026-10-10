"use client";

import { useMemo, useState, useTransition } from "react";
import { Download, Loader2, ShieldCheck, FileText, Layers } from "@/lib/icons";
import { buildHandoverPack } from "@/app/dashboard/tools/handover/actions";
import { toast } from "@/lib/toast";
import Page from "./Page";

// Header action pills (rule #16 · #13) — primary (non-money) = onyx; utility = white.
const HBTN_PRIMARY =
  "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full bg-primary px-3 text-[12px] font-medium text-white hover:bg-primary-hover disabled:opacity-50";
const HBTN_UTIL =
  "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-3 text-[12px] font-medium text-muted transition-colors hover:bg-ink/5 hover:text-ink disabled:opacity-50";

/**
 * Handover / O&M pack builder (WEB-345) — pick a customer/job, tick the
 * certificates + saved files to include, and build one branded PDF. Sensible
 * default selection = completed certs + test-result/RAMS-looking documents;
 * when a job is picked, its own certs + linked files are pre-selected instead.
 * The heavy lifting (render + merge + save) happens in the server action.
 */
const FIELD =
  "h-[40px] w-full rounded-lg border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-ink/40 focus:bg-paper";
const LABEL = "text-[12px] text-faint";

type Cert = {
  id: string;
  label: string;
  client: string;
  address: string | null;
  status: "in_progress" | "completed";
  jobId: string | null;
  date: string | null;
};
type Doc = {
  id: string;
  name: string;
  kind: string | null;
  mime: string | null;
  jobLinkIds: string[];
  customerLinkIds: string[];
};
type Target = { id: string; name: string };

const DOC_KEYWORDS = /(test|rams|risk|method|schedule|cert|report|inspection|handover|o&m)/i;
const MERGEABLE = /(pdf|jpe?g|png)/i;

export default function HandoverTool({
  certs,
  documents,
  customers,
  jobs,
  today,
  preparedBy,
}: {
  certs: Cert[];
  documents: Doc[];
  customers: Target[];
  jobs: Target[];
  today: string;
  preparedBy: string;
}) {
  const [title, setTitle] = useState("Handover & O&M Pack");
  const [date, setDate] = useState(today);
  const [recipient, setRecipient] = useState(""); // "customer:<id>" | "job:<id>" | ""
  const [address, setAddress] = useState("");
  const [by, setBy] = useState(preparedBy || "");

  const computeDefaults = (rec: string) => {
    const [kind, id] = rec.split(":");
    const certSel = new Set<string>();
    const docSel = new Set<string>();
    if (kind === "job" && id) {
      certs.forEach((c) => c.jobId === id && c.status === "completed" && certSel.add(c.id));
      documents.forEach((d) => d.jobLinkIds.includes(id) && docSel.add(d.id));
    } else if (kind === "customer" && id) {
      documents.forEach((d) => d.customerLinkIds.includes(id) && docSel.add(d.id));
    }
    // Fall back to a sane global default when the context matched nothing.
    if (certSel.size === 0) certs.forEach((c) => c.status === "completed" && certSel.add(c.id));
    if (docSel.size === 0) documents.forEach((d) => DOC_KEYWORDS.test(d.name) && docSel.add(d.id));
    return { certSel, docSel };
  };

  const initial = useMemo(() => computeDefaults(""), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [certSel, setCertSel] = useState<Set<string>>(initial.certSel);
  const [docSel, setDocSel] = useState<Set<string>>(initial.docSel);

  const [building, start] = useTransition();
  const [result, setResult] = useState<{ name: string; url: string | null; skipped: string[] } | null>(null);

  const recipientName = useMemo(() => {
    const [kind, id] = recipient.split(":");
    if (kind === "customer") return customers.find((c) => c.id === id)?.name ?? "";
    if (kind === "job") return jobs.find((j) => j.id === id)?.name ?? "";
    return "";
  }, [recipient, customers, jobs]);

  function onRecipientChange(rec: string) {
    setRecipient(rec);
    const d = computeDefaults(rec);
    setCertSel(d.certSel);
    setDocSel(d.docSel);
    setResult(null);
  }

  const toggle = (set: Set<string>, id: string, apply: (s: Set<string>) => void) => {
    const next = new Set(set);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    apply(next);
  };

  const totalSelected = certSel.size + docSel.size;

  function build() {
    setResult(null);
    start(async () => {
      const res = await buildHandoverPack({
        title,
        date,
        preparedBy: by,
        recipientName,
        recipientAddress: address,
        jobId: recipient.startsWith("job:") ? recipient.slice(4) : null,
        certIds: [...certSel],
        documentIds: [...docSel],
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setResult({ name: res.name, url: res.url, skipped: res.skipped });
      toast.success(recipient.startsWith("job:") ? "Handover pack saved to the job" : "Handover pack ready to download");
    });
  }

  const headerActions = (
    <div className="flex items-center gap-2">
      <button onClick={build} disabled={building || totalSelected === 0} title="Build pack" className={HBTN_PRIMARY}>
        {building ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Layers className="h-3.5 w-3.5" />}
        Build pack ({totalSelected})
      </button>
      {result?.url ? (
        <a href={result.url} target="_blank" rel="noopener noreferrer" title="Download pack" className={HBTN_UTIL}>
          <Download className="h-3.5 w-3.5" /> Download pack
        </a>
      ) : null}
    </div>
  );

  return (
    <Page
      breadcrumb={[{ label: "Workspace" }, { label: "More tools", href: "/dashboard/tools" }, { label: "Handover pack" }]}
      title="Handover pack"
      actions={headerActions}
    >
      <div className="space-y-6">
      <p className="text-[13px] text-muted">
        Bundle the certificates and saved files for a job into one branded PDF you can hand to the client.
      </p>
      {result?.skipped.length ? (
        <p className="text-[12px] text-faint">
          Listed in contents but not merged (unsupported file type): {result.skipped.join(", ")}
        </p>
      ) : null}

      {/* Pack details */}
      <section>
        <h2 className="text-[13px] font-semibold text-ink">Pack details</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 sm:col-span-2">
            <span className={LABEL}>Prepared for</span>
            <select className={FIELD} value={recipient} onChange={(e) => onRecipientChange(e.target.value)}>
              <option value="">Select a customer or job…</option>
              {customers.length > 0 ? (
                <optgroup label="Customers">
                  {customers.map((c) => (
                    <option key={`c${c.id}`} value={`customer:${c.id}`}>{c.name}</option>
                  ))}
                </optgroup>
              ) : null}
              {jobs.length > 0 ? (
                <optgroup label="Jobs">
                  {jobs.map((j) => (
                    <option key={`j${j.id}`} value={`job:${j.id}`}>{j.name}</option>
                  ))}
                </optgroup>
              ) : null}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className={LABEL}>Pack title</span>
            <input className={FIELD} value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1">
            <span className={LABEL}>Date</span>
            <input type="date" className={FIELD} value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1">
            <span className={LABEL}>Site address (optional)</span>
            <input className={FIELD} value={address} onChange={(e) => setAddress(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1">
            <span className={LABEL}>Prepared by</span>
            <input className={FIELD} value={by} onChange={(e) => setBy(e.target.value)} />
          </label>
        </div>
      </section>

      {/* Certificates */}
      <PickSection
        icon={<ShieldCheck className="h-4 w-4" />}
        title="Certificates"
        empty="No certificates yet."
        onAll={() => setCertSel(new Set(certs.map((c) => c.id)))}
        onNone={() => setCertSel(new Set())}
        show={certs.length > 0}
      >
        {certs.map((c) => (
          <Row
            key={c.id}
            checked={certSel.has(c.id)}
            onToggle={() => toggle(certSel, c.id, setCertSel)}
            title={`${c.label} — ${c.client}`}
            meta={[c.address ?? "", c.date ?? "", c.status === "completed" ? "Completed" : "In progress"].filter(Boolean).join(" · ")}
          />
        ))}
      </PickSection>

      {/* Documents */}
      <PickSection
        icon={<FileText className="h-4 w-4" />}
        title="Saved files"
        empty="No saved files yet. Export a Schedule of Test Results or save a RAMS pack first."
        onAll={() => setDocSel(new Set(documents.map((d) => d.id)))}
        onNone={() => setDocSel(new Set())}
        show={documents.length > 0}
      >
        {documents.map((d) => {
          const mergeable = MERGEABLE.test(d.mime ?? "") || MERGEABLE.test(d.name);
          return (
            <Row
              key={d.id}
              checked={docSel.has(d.id)}
              onToggle={() => toggle(docSel, d.id, setDocSel)}
              title={d.name}
              meta={mergeable ? d.kind ?? "" : "Listed in contents (can't merge this file type)"}
              muted={!mergeable}
            />
          );
        })}
      </PickSection>

      </div>
    </Page>
  );
}

function PickSection({
  icon,
  title,
  empty,
  show,
  onAll,
  onNone,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  empty: string;
  show: boolean;
  onAll: () => void;
  onNone: () => void;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-[13px] font-semibold text-ink">
          <span className="text-faint">{icon}</span> {title}
        </h3>
        {show ? (
          <div className="flex items-center gap-3 text-[12px]">
            <button onClick={onAll} className="text-muted hover:text-ink">All</button>
            <button onClick={onNone} className="text-muted hover:text-ink">None</button>
          </div>
        ) : null}
      </div>
      {show ? <div className="mt-3 space-y-1">{children}</div> : <p className="mt-2 text-[13px] text-faint">{empty}</p>}
    </section>
  );
}

function Row({
  checked,
  onToggle,
  title,
  meta,
  muted = false,
}: {
  checked: boolean;
  onToggle: () => void;
  title: string;
  meta?: string;
  muted?: boolean;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-lg px-2 py-2 hover:bg-canvas">
      <input type="checkbox" checked={checked} onChange={onToggle} className="mt-0.5 h-4 w-4 accent-ink" />
      <span className="min-w-0">
        <span className={`block truncate text-[13px] ${muted ? "text-muted" : "text-ink"}`}>{title}</span>
        {meta ? <span className="block truncate text-[12px] text-faint">{meta}</span> : null}
      </span>
    </label>
  );
}
