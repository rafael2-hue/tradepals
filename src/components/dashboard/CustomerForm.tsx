"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { Loader2, Trash2, Merge } from "@/lib/icons";
import { createContact, updateContact, deleteContact, mergeContacts } from "@/app/dashboard/customers/actions";

// Browser-only Mapbox address search — standardised, geocoded addresses (WEB-215).
const AddressAutocomplete = dynamic(() => import("@/components/AddressAutocomplete"), { ssr: false });

type Contact = { id: string; name: string; phone: string; email: string; address: string; notes: string };

const FIELD =
  "h-[42px] w-full rounded-lg border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-brand-400 focus:bg-paper";
const LABEL = "text-[12px] text-faint";

/** Create / edit / delete / merge a customer contact (WEB-50). */
export default function CustomerForm({
  contact,
  others = [],
  flat = false,
}: {
  contact?: Contact;
  others?: { id: string; name: string }[];
  flat?: boolean;
}) {
  const router = useRouter();
  const editing = !!contact;
  const [f, setF] = useState({
    name: contact?.name ?? "",
    phone: contact?.phone ?? "",
    email: contact?.email ?? "",
    address: contact?.address ?? "",
    notes: contact?.notes ?? "",
  });
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [mergeId, setMergeId] = useState("");

  function set<K extends keyof typeof f>(k: K, v: string) {
    setF((p) => ({ ...p, [k]: v }));
    setSaved(false);
  }

  function save() {
    setError(null);
    setSaved(false);
    start(async () => {
      if (editing) {
        const r = await updateContact(contact!.id, f);
        if (r.error) setError(r.error);
        else {
          setSaved(true);
          router.refresh();
        }
      } else {
        const r = await createContact(f);
        if (r.error) setError(r.error);
        else if (r.id) router.push(`/dashboard/customers/c:${r.id}`);
      }
    });
  }

  function remove() {
    if (!editing || !window.confirm("Delete this customer? Their jobs are kept but unlinked.")) return;
    setError(null);
    start(async () => {
      const r = await deleteContact(contact!.id);
      if (r.error) setError(r.error);
      else router.push("/dashboard/customers");
    });
  }

  function doMerge() {
    if (!editing || !mergeId) return;
    setError(null);
    start(async () => {
      const r = await mergeContacts(contact!.id, mergeId);
      if (r.error) setError(r.error);
      else {
        setMergeId("");
        router.refresh();
      }
    });
  }

  return (
    <section className={flat ? "" : "rounded-[18px] border border-line bg-paper p-5"}>
      <h2 className="text-[13px] font-semibold text-ink">{editing ? "Customer details" : "New customer"}</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1"><span className={LABEL}>Name</span><input className={FIELD} value={f.name} onChange={(e) => set("name", e.target.value)} /></label>
        <label className="flex flex-col gap-1"><span className={LABEL}>Phone</span><input className={FIELD} value={f.phone} onChange={(e) => set("phone", e.target.value)} /></label>
        <label className="flex flex-col gap-1"><span className={LABEL}>Email</span><input className={FIELD} type="email" value={f.email} onChange={(e) => set("email", e.target.value)} /></label>
        <label className="flex flex-col gap-1"><span className={LABEL}>Address</span><AddressAutocomplete value={f.address} placeholder="Search an address…" className={FIELD} onChange={(v) => set("address", v)} onSelect={(s) => set("address", s.address)} /></label>
        <label className="flex flex-col gap-1 sm:col-span-2"><span className={LABEL}>Notes</span><textarea className={`${FIELD} h-auto py-2`} rows={2} value={f.notes} onChange={(e) => set("notes", e.target.value)} /></label>
      </div>

      <div className="mt-4 flex items-center gap-3">
        <button
          onClick={save}
          disabled={pending || !f.name.trim()}
          className="flex h-[44px] items-center gap-2 rounded-full bg-ink px-5 text-[13px] font-medium text-white hover:bg-ink-700 disabled:opacity-50"
        >
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} {editing ? "Save" : "Create customer"}
        </button>
        {saved ? <span className="text-[13px] text-green-600">Saved ✓</span> : null}
        {error ? <span className="text-[13px] text-red-600">{error}</span> : null}
      </div>

      {editing ? (
        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-line pt-4">
          {others.length > 0 ? (
            <div className="flex items-center gap-2">
              <Merge className="h-4 w-4 text-faint" />
              <select
                value={mergeId}
                onChange={(e) => setMergeId(e.target.value)}
                className="h-[38px] rounded-lg border border-line bg-canvas px-2.5 text-[13px] text-ink outline-none focus:border-brand-400"
              >
                <option value="">Merge a duplicate in…</option>
                {others.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
              <button
                onClick={doMerge}
                disabled={pending || !mergeId}
                className="h-[38px] rounded-full border border-line bg-paper px-3.5 text-[13px] font-medium text-ink hover:bg-canvas disabled:opacity-50"
              >
                Merge
              </button>
            </div>
          ) : null}
          <button
            onClick={remove}
            disabled={pending}
            className="ml-auto inline-flex h-[38px] items-center gap-1.5 rounded-full border border-red-200 px-3.5 text-[13px] font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" /> Delete
          </button>
        </div>
      ) : null}
    </section>
  );
}
