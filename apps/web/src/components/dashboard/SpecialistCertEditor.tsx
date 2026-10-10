"use client";

import { useRef, useState, useTransition } from "react";
import { Plus, Trash2 } from "@/lib/icons";
import {
  saveSpecialistCert,
  autofillSpecialistCert,
  signCertificate,
  type SpecialistCertFields,
} from "@/app/dashboard/certificates/actions";
import { HeaderSlot } from "./HeaderSlot";
import CertHeaderActions, { type AssistResult } from "./CertHeaderActions";
import type { AudioCapture } from "@/lib/useMicRecorder";
import { toast } from "@/lib/toast";
import CertCustomerLinkCard, { type CertLinkJob } from "./CertCustomerLinkCard";
import SignaturePad from "./SignaturePad";
import { signatureNote } from "@/lib/cert-signature";
import { specialistSpec, type SpecialistCertType, type SpecField, type SpecialistTypeData } from "@/lib/specialist-certs";
import type { CertEditFields } from "@/lib/certificates-types";

/**
 * Specialist certificate editor (WEB-298) — PAT / fire alarm / emergency lighting /
 * EV charger. The shared header writes the normal cert columns; the type-specific
 * detail fields + tables (from the spec) write `type_data`. One component covers all
 * four via SPECIALIST_SPECS; the PDF renders from the same spec.
 */
const FIELD =
  "h-[38px] w-full rounded-lg border border-line bg-canvas px-2.5 text-[13px] text-ink outline-none focus:border-ink/40";
const AREA =
  "w-full rounded-lg border border-line bg-canvas px-2.5 py-2 text-[13px] text-ink outline-none focus:border-ink/40 resize-y";

const HEADER_FIELDS: { key: keyof CertEditFields; label: string; type?: string }[] = [
  { key: "client_name", label: "Client name" },
  { key: "client_address", label: "Client address" },
  { key: "client_phone", label: "Client phone", type: "tel" },
  { key: "client_email", label: "Client email", type: "email" },
  { key: "installation_address", label: "Installation address" },
  { key: "installation_description", label: "Description of installation" },
  { key: "installation_occupier", label: "Occupier" },
  { key: "contractor_name", label: "Contractor" },
  { key: "contractor_registration", label: "Registration / scheme" },
  { key: "inspector_name", label: "Inspector / tester" },
  { key: "inspector_position", label: "Position" },
  { key: "certificate_number", label: "Certificate no." },
  { key: "date_of_inspection", label: "Date", type: "date" },
  { key: "date_of_next_inspection", label: "Retest / next due", type: "date" },
];

const HEADER_KEYS = HEADER_FIELDS.map((f) => f.key);

function DetailField({ field, value, onChange }: { field: SpecField; value: string; onChange: (v: string) => void }) {
  if (field.type === "select") {
    return (
      <select className={FIELD} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">—</option>
        {field.options?.map((o) => (
          <option key={o} value={o}>{o}</option>
        ))}
      </select>
    );
  }
  if (field.type === "textarea") {
    return <textarea rows={2} className={AREA} value={value} onChange={(e) => onChange(e.target.value)} />;
  }
  return <input type={field.type === "date" ? "date" : field.type === "number" ? "text" : "text"} inputMode={field.type === "number" ? "decimal" : undefined} className={FIELD} value={value} onChange={(e) => onChange(e.target.value)} />;
}

export default function SpecialistCertEditor({
  id,
  type,
  header,
  typeData,
  signature = null,
  jobs,
  linkedJobId,
}: {
  id: string;
  type: SpecialistCertType;
  header: CertEditFields;
  typeData: SpecialistTypeData;
  /** The inspector's drawn signature, if it's been signed. */
  signature?: string | null;
  jobs: CertLinkJob[];
  linkedJobId: string | null;
}) {
  const spec = specialistSpec(type);
  const [hdr, setHdr] = useState<Record<string, string>>(() =>
    Object.fromEntries(HEADER_KEYS.map((k) => [k, String(header[k] ?? "")])),
  );
  const [details, setDetails] = useState<Record<string, string>>(() => ({ ...(typeData.details ?? {}) }));
  const [tables, setTables] = useState<Record<string, Array<Record<string, string>>>>(() => {
    const seed: Record<string, Array<Record<string, string>>> = {};
    for (const tbl of spec.tables) seed[tbl.key] = typeData.tables?.[tbl.key] ?? [];
    return seed;
  });
  const [status, setStatus] = useState(header.status === "completed" ? "completed" : "in_progress");
  const [sig, setSig] = useState<string | null>(signature);
  const savedSig = useRef<string | null>(signature);
  const [pending, start] = useTransition();

  const setRow = (tableKey: string, i: number, colKey: string, v: string) =>
    setTables((prev) => ({
      ...prev,
      [tableKey]: prev[tableKey].map((r, x) => (x === i ? { ...r, [colKey]: v } : r)),
    }));
  const addRow = (tableKey: string) => setTables((prev) => ({ ...prev, [tableKey]: [...prev[tableKey], {}] }));
  const removeRow = (tableKey: string, i: number) =>
    setTables((prev) => ({ ...prev, [tableKey]: prev[tableKey].filter((_, x) => x !== i) }));

  // WEB-428 — the header's "Autofill with AI" (voice) and "Photo Capture with AI"
  // (many photos) fill the shared header + this type's detail fields & tables; the AI
  // uses the cert's table titles to place the schedule rows.
  const applyResult = (res: {
    header: Record<string, string>;
    details: Record<string, string>;
    tables: Record<string, Array<Record<string, string>>>;
  }) => {
    setHdr((prev) => ({ ...prev, ...res.header }));
    setDetails((prev) => ({ ...prev, ...res.details }));
    setTables((prev) => {
      const next = { ...prev };
      for (const t of spec.tables) {
        const rows = res.tables[t.key];
        if (rows && rows.length) next[t.key] = [...(prev[t.key] ?? []), ...rows];
      }
      return next;
    });
  };
  const fillFromAudio = async (audio: AudioCapture): Promise<AssistResult> => {
    const res = await autofillSpecialistCert({ type, audioBase64: audio.base64, audioMime: audio.mime });
    if (!res.ok) return { ok: false, error: res.error };
    applyResult(res);
    return { ok: true };
  };
  const fillFromImages = async (images: { base64: string; mime: string }[]): Promise<AssistResult> => {
    const res = await autofillSpecialistCert({ type, images });
    if (!res.ok) return { ok: false, error: res.error };
    applyResult(res);
    return { ok: true };
  };

  /** Persist the current editor state and resolve — shared by the Save button and the
   *  save-before-download flow (so the PDF always reflects what's on screen), the
   *  signature included when it's changed. */
  async function persist(): Promise<{ error: string | null }> {
    const payload: SpecialistCertFields = {
      status,
      certificate_number: hdr.certificate_number ?? "",
      client_name: hdr.client_name ?? "",
      client_address: hdr.client_address ?? "",
      client_phone: hdr.client_phone ?? "",
      client_email: hdr.client_email ?? "",
      installation_address: hdr.installation_address ?? "",
      installation_description: hdr.installation_description ?? "",
      installation_occupier: hdr.installation_occupier ?? "",
      contractor_name: hdr.contractor_name ?? "",
      contractor_registration: hdr.contractor_registration ?? "",
      contractor_phone: header.contractor_phone ?? "",
      contractor_email: header.contractor_email ?? "",
      inspector_name: hdr.inspector_name ?? "",
      inspector_position: hdr.inspector_position ?? "",
      date_of_inspection: hdr.date_of_inspection ?? "",
      date_of_next_inspection: hdr.date_of_next_inspection ?? "",
      overall_comments: hdr.overall_comments ?? "",
      type_data: { details, tables },
    };
    const res = await saveSpecialistCert(id, payload);
    if (res.error || sig === savedSig.current) return res;
    const signed = await signCertificate(id, sig);
    if (!signed.error) savedSig.current = sig;
    return signed;
  }

  function save() {
    start(async () => {
      const { error } = await persist();
      if (error) toast.error(error);
      else toast.success("Certificate saved");
    });
  }

  return (
    <div className="space-y-5">
      {/* WEB-428 — the four header actions (Autofill / Photo / Save / Download) portal
          into the pinned PageHeader. */}
      <HeaderSlot>
        <CertHeaderActions
          certId={id}
          onAudio={fillFromAudio}
          onImages={fillFromImages}
          onSave={save}
          onPersist={persist}
          saving={pending}
        />
      </HeaderSlot>
      <CertCustomerLinkCard certId={id} jobs={jobs} linkedJobId={linkedJobId} />
      <Card title="Certificate details">
        <div className="grid gap-3 sm:grid-cols-2">
          {HEADER_FIELDS.map((f) => (
            <label key={f.key} className="flex flex-col gap-1">
              <span className="text-[12px] text-faint">{f.label}</span>
              <input
                type={f.type === "date" ? "date" : "text"}
                className={FIELD}
                value={hdr[f.key] ?? ""}
                onChange={(e) => setHdr((prev) => ({ ...prev, [f.key]: e.target.value }))}
              />
            </label>
          ))}
        </div>
      </Card>

      {spec.details.length ? (
        <Card title="Specifics">
          <div className="grid gap-3 sm:grid-cols-2">
            {spec.details.map((f) => (
              <label key={f.key} className={`flex flex-col gap-1 ${f.type === "textarea" ? "sm:col-span-2" : ""}`}>
                <span className="text-[12px] text-faint">{f.label}</span>
                <DetailField field={f} value={details[f.key] ?? ""} onChange={(v) => setDetails((prev) => ({ ...prev, [f.key]: v }))} />
              </label>
            ))}
          </div>
        </Card>
      ) : null}

      {spec.tables.map((tbl) => (
        <Card key={tbl.key} title={tbl.label}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left">
              <thead>
                <tr>
                  {tbl.columns.map((c) => (
                    <th key={c.key} className="px-1.5 pb-1.5 text-[11px] font-medium text-faint">{c.label}</th>
                  ))}
                  <th className="w-8" />
                </tr>
              </thead>
              <tbody>
                {(tables[tbl.key] ?? []).map((row, i) => (
                  <tr key={i}>
                    {tbl.columns.map((c) => (
                      <td key={c.key} className="px-1 py-1">
                        <input className={`${FIELD} h-[34px]`} value={row[c.key] ?? ""} onChange={(e) => setRow(tbl.key, i, c.key, e.target.value)} />
                      </td>
                    ))}
                    <td className="px-1">
                      <button type="button" onClick={() => removeRow(tbl.key, i)} className="rounded-full p-1.5 text-faint hover:bg-ink/5 hover:text-red-600 transition-colors active:bg-ink/10" aria-label="Remove row">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button type="button" onClick={() => addRow(tbl.key)} className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink">
            <Plus className="h-3.5 w-3.5" /> Add row
          </button>
        </Card>
      ))}

      <Card title="Comments">
        <textarea rows={3} className={AREA} value={hdr.overall_comments ?? ""} onChange={(e) => setHdr((prev) => ({ ...prev, overall_comments: e.target.value }))} placeholder="Any comments or limitations…" />
        <p className="mt-3 rounded-lg bg-canvas px-3 py-2 text-[12px] text-muted">{spec.declaration}</p>
      </Card>

      {/* Signed on the screen; saved with the certificate (Save, or before Download). */}
      <Card title="Signature">
        <div className="max-w-xl">
          <SignaturePad value={sig} onChange={setSig} disabled={pending} />
          <p className="mt-2 text-[12px] text-faint">{signatureNote(type)}</p>
        </div>
      </Card>

      {/* Mark-completed is a form control (not a page action) — stays in the body (#16). */}
      <label className="flex items-center gap-2 text-[13px] text-ink">
        <input type="checkbox" checked={status === "completed"} onChange={(e) => setStatus(e.target.checked ? "completed" : "in_progress")} className="h-4 w-4 accent-ink" />
        Mark completed
      </label>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-[13px] font-semibold text-ink">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}
