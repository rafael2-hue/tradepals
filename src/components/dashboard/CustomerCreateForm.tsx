"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Loader2 } from "@/lib/icons";
import Button from "./Button";

// Mapbox SearchBox is a browser web-component — load client-only (mirrors AddressField).
const AddressAutocomplete = dynamic(() => import("@/components/AddressAutocomplete"), { ssr: false });

const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN || "";

const PANEL_INPUT =
  "w-full rounded-lg border border-line bg-canvas px-2.5 py-2 text-[13px] text-ink outline-none placeholder:text-faint focus:border-brand-400";

export type NewCustomer = { name: string; phone: string; email: string; address: string };
export type PickedCoords = { lat: number; lng: number } | null;

const EMPTY: NewCustomer = { name: "", phone: "", email: "", address: "" };

/**
 * Inline "Create new customer" form shared by the Job (WEB-447) and Project (WEB-448)
 * CustomerPanels — one form, never a parallel path.
 *
 * WEB-453 — the Address field is a Mapbox Geocoding autocomplete (typeahead). Picking
 * a suggestion captures the structured address + lat/lng and shows a small map-preview
 * card pinned top-right of the screen. The caller persists the coords where the schema
 * allows (the Job stores customer_lat/lng); `AddressAutocomplete` degrades to a plain
 * text input when NEXT_PUBLIC_MAPBOX_TOKEN is absent, so the form always works.
 */
export default function CustomerCreateForm({
  pending,
  showBack,
  onBack,
  onSubmit,
}: {
  pending: boolean;
  showBack: boolean;
  onBack: () => void;
  onSubmit: (form: NewCustomer, coords: PickedCoords) => void;
}) {
  const [form, setForm] = useState<NewCustomer>(EMPTY);
  const [coords, setCoords] = useState<PickedCoords>(null);

  function submit() {
    if (!form.name.trim() || pending) return;
    onSubmit({ ...form, name: form.name.trim() }, coords);
  }

  const onEnter = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      submit();
    }
  };

  // Static map thumbnail for the picked pin — onyx marker (blue stays money-only, #2).
  const preview =
    coords && MAPBOX_TOKEN
      ? `https://api.mapbox.com/styles/v1/mapbox/streets-v12/static/pin-s+0d0d0d(${coords.lng},${coords.lat})/${coords.lng},${coords.lat},14,0/280x150@2x?access_token=${MAPBOX_TOKEN}`
      : null;

  return (
    <>
      <div className="space-y-1.5 p-2">
        <input
          type="text"
          value={form.name}
          autoFocus
          placeholder="Name (required)"
          disabled={pending}
          onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
          onKeyDown={onEnter}
          className={PANEL_INPUT}
        />
        <input
          type="tel"
          value={form.phone}
          placeholder="Phone"
          disabled={pending}
          onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
          onKeyDown={onEnter}
          className={PANEL_INPUT}
        />
        <input
          type="email"
          value={form.email}
          placeholder="Email"
          disabled={pending}
          onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
          onKeyDown={onEnter}
          className={PANEL_INPUT}
        />
        {/* WEB-453 — address typeahead; a pick captures coords + shows the preview card.
            Typing (no pick) clears stale coords so the pin never lags the text. */}
        <AddressAutocomplete
          value={form.address}
          onChange={(address) => {
            setForm((p) => ({ ...p, address }));
            setCoords(null);
          }}
          onSelect={({ address, lat, lng }) => {
            setForm((p) => ({ ...p, address }));
            setCoords({ lat, lng });
          }}
          placeholder="Search an address…"
          className={PANEL_INPUT}
        />
        <div className="flex items-center justify-end gap-1.5 pt-0.5">
          {showBack ? (
            <Button onClick={onBack} disabled={pending}>
              Back
            </Button>
          ) : null}
          <Button variant="primary" onClick={submit} disabled={pending || !form.name.trim()}>
            {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            Create customer
          </Button>
        </div>
      </div>

      {/* Map-preview card, pinned top-right of the screen (WEB-453). */}
      {preview ? (
        <div className="fixed right-4 top-4 z-[95] w-[240px] overflow-hidden rounded-lg border border-line bg-paper shadow-lift">
          {/* eslint-disable-next-line @next/next/no-img-element -- external Mapbox static tile */}
          <img src={preview} alt="Selected address location" className="block h-[130px] w-full object-cover" />
          <p className="truncate px-2.5 py-2 text-[12px] text-muted" title={form.address}>
            {form.address}
          </p>
        </div>
      ) : null}
    </>
  );
}
