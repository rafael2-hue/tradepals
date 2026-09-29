'use client';

import type { FC } from 'react';
import { SearchBox } from '@mapbox/search-js-react';

type Selection = { address: string; lat: number; lng: number };

type Props = {
  value: string;
  onChange: (value: string) => void;
  onSelect: (selection: Selection) => void;
  placeholder?: string;
  className?: string;
};

// SPT-377 — Mapbox Search JS address autocomplete (house-number accurate,
// returns coords on select). Needs a free Mapbox public token in
// NEXT_PUBLIC_MAPBOX_TOKEN. Restricted to UK addresses via options.country.
const TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN || '';

// @mapbox/search-js-react ships loose JSX typings for its web-component
// wrapper — cast to a plain component so TS stays happy.
const Box = SearchBox as unknown as FC<Record<string, unknown>>;

export default function AddressAutocomplete({
  value,
  onChange,
  onSelect,
  placeholder,
  className,
}: Props) {
  // No token yet → plain input so the form still renders (add the token to
  // enable accurate suggestions).
  if (!TOKEN) {
    return (
      <input
        type="text"
        autoComplete="off"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={className}
      />
    );
  }

  return (
    <Box
      accessToken={TOKEN}
      value={value}
      onChange={(text: string) => onChange(text)}
      onRetrieve={(res: {
        features?: Array<{
          geometry?: { coordinates?: [number, number] };
          properties?: { full_address?: string; place_name?: string; name?: string };
        }>;
      }) => {
        const f = res?.features?.[0];
        const coords = f?.geometry?.coordinates ?? [];
        const lng = Number(coords[0]);
        const lat = Number(coords[1]);
        const address =
          f?.properties?.full_address ||
          f?.properties?.place_name ||
          f?.properties?.name ||
          value;
        if (Number.isFinite(lat) && Number.isFinite(lng)) {
          onChange(address);
          onSelect({ address, lat, lng });
        }
      }}
      options={{ country: 'GB', language: 'en', types: 'address' }}
      placeholder={placeholder}
    />
  );
}
