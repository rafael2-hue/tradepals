// SPT-103 — lightweight forward geocoder backed by OSM Nominatim.
//
// We don't have expo-location installed (would force another native
// rebuild) and Google Geocoding needs a paid API key. Nominatim is
// free, requires no key, and handles UK postcode + street formats well
// enough for electrician job pins. Their usage policy asks for:
//   • a User-Agent identifying the app
//   • <= 1 request/second sustained
//   • caching of results so we don't re-query identical addresses
//
// We hit those by:
//   • setting User-Agent: "TradePals iOS / contact: rafael.jvj22@gmail.com"
//   • caching every successful lookup in an in-memory Map (process
//     lifetime); the lookup volume per session is tiny (~1 per JobDetail
//     open) so AsyncStorage persistence isn't worth the complexity yet.
//
// Failures degrade gracefully — `null` is returned, callers render
// without a map.

import AsyncStorage from '@react-native-async-storage/async-storage';

export type GeoCoord = { lat: number; lng: number };

const inMemoryCache = new Map<string, GeoCoord>();
const PERSISTENT_CACHE_KEY = 'tp.geocode.cache.v1';
let persistentCache: Record<string, GeoCoord> | null = null;

async function loadPersistentCache(): Promise<Record<string, GeoCoord>> {
  if (persistentCache) return persistentCache;
  try {
    const raw = await AsyncStorage.getItem(PERSISTENT_CACHE_KEY);
    persistentCache = raw ? JSON.parse(raw) : {};
  } catch {
    persistentCache = {};
  }
  return persistentCache!;
}

async function savePersistentCache(): Promise<void> {
  if (!persistentCache) return;
  try {
    await AsyncStorage.setItem(PERSISTENT_CACHE_KEY, JSON.stringify(persistentCache));
  } catch {
    /* best effort */
  }
}

function normalise(address: string): string {
  return address.trim().toLowerCase().replace(/\s+/g, ' ');
}

// SPT-120 — type-ahead suggestions for the AddressAutocomplete picker.
//
// Backed by Photon (https://photon.komoot.io) instead of Nominatim's
// /search: Photon indexes the same OSM data into Elasticsearch, so it's
// noticeably faster on partial queries and ranks "house number + street"
// matches higher — exactly what type-ahead needs. No API key, no
// rate-limit policy to police.
//
// Each suggestion is broken into a primary / secondary pair:
//   primary   = "12 Downing Street"          (house number + street)
//   secondary = "London, SW1A 2AA"           (town + postcode)
// AddressAutocomplete renders these on two lines so the user can scan
// the list quickly. The committed value joins them with a comma:
//   "12 Downing Street, London, SW1A 2AA"
// — short, parseable, and what the customer would actually write on
// their door.
export type AddressSuggestion = {
  /** Single-line clean address — what we commit when the user taps. */
  formatted: string;
  /** Headline line shown in bold in the suggestion list. */
  primary: string;
  /** Smaller line under primary — town + postcode. May be empty. */
  secondary: string;
  lat: number;
  lng: number;
};

type PhotonFeature = {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    name?: string;
    housenumber?: string;
    street?: string;
    city?: string;
    town?: string;
    village?: string;
    suburb?: string;
    state?: string;
    county?: string;
    postcode?: string;
    country?: string;
    country_code?: string;
    type?: string;
  };
};

function buildPrimary(props: NonNullable<PhotonFeature['properties']>): string {
  const housenumber = props.housenumber?.trim();
  const street = props.street?.trim();
  if (housenumber && street) return `${housenumber} ${street}`;
  if (street) return street;
  // Fallback to the place name (useful for postcode-only or
  // city/region queries where there's no street).
  return props.name?.trim() || '';
}

function buildSecondary(props: NonNullable<PhotonFeature['properties']>): string {
  // Pick the best "town" label — Photon doesn't always populate `city`
  // (rural postcodes use `village` or `town`).
  const town = props.city?.trim() || props.town?.trim() || props.village?.trim() || props.suburb?.trim() || '';
  const postcode = props.postcode?.trim();
  return [town, postcode].filter(Boolean).join(', ');
}

export async function searchAddresses(
  query: string,
  signal?: AbortSignal,
): Promise<AddressSuggestion[]> {
  const trimmed = query.trim();
  if (trimmed.length < 3) return [];

  try {
    // UK bbox (covers GB + Northern Ireland) — forces Photon to only
    // return matches inside our service area. Earlier versions filtered
    // country_code locally but Photon doesn't always populate it,
    // so non-GB results (Wodonga AU, George ZA) leaked through.
    //   minLon, minLat, maxLon, maxLat
    const UK_BBOX = '-8.65,49.8,1.78,60.86';
    // `lang=en` so Photon prefers English labels for UK results.
    // `limit=8` — we dedupe and filter locally so over-fetch a bit.
    const url =
      `https://photon.komoot.io/api/` +
      `?limit=8&lang=en&bbox=${UK_BBOX}` +
      `&q=${encodeURIComponent(trimmed)}`;
    const res = await fetch(url, {
      signal,
      headers: {
        'User-Agent': 'TradePals iOS / rafael.jvj22@gmail.com',
        Accept: 'application/json',
      },
    });
    if (!res.ok) return [];
    const json = (await res.json()) as { features?: PhotonFeature[] };
    const features = json.features ?? [];

    const seen = new Set<string>();
    const suggestions: AddressSuggestion[] = [];

    for (const f of features) {
      const props = f.properties ?? {};
      // Belt-and-braces — Photon's bbox isn't perfect at edges, so
      // drop anything explicitly tagged non-GB.
      if (props.country_code && props.country_code.toLowerCase() !== 'gb') continue;
      if (props.country && !/(United Kingdom|England|Scotland|Wales|Northern Ireland)/i.test(props.country)) continue;
      const coords = f.geometry?.coordinates;
      if (!coords || coords.length !== 2) continue;
      const [lng, lat] = coords;
      if (Number.isNaN(lat) || Number.isNaN(lng)) continue;

      const primary = buildPrimary(props);
      if (!primary) continue;
      const secondary = buildSecondary(props);
      const formatted = secondary ? `${primary}, ${secondary}` : primary;

      // Dedupe on the formatted address — Photon sometimes returns
      // multiple OSM nodes for the same building (front door + back
      // door) which collapse to identical strings.
      if (seen.has(formatted)) continue;
      seen.add(formatted);

      suggestions.push({ formatted, primary, secondary, lat, lng });
      if (suggestions.length >= 6) break;
    }

    return suggestions;
  } catch (err) {
    if ((err as any)?.name === 'AbortError') return [];
    return [];
  }
}

export async function geocodeAddress(address: string): Promise<GeoCoord | null> {
  const key = normalise(address);
  if (!key) return null;

  // Memory hit (fastest path within a session)
  if (inMemoryCache.has(key)) return inMemoryCache.get(key)!;

  // Persistent hit (across sessions — addresses rarely change)
  const persisted = await loadPersistentCache();
  if (persisted[key]) {
    inMemoryCache.set(key, persisted[key]);
    return persisted[key];
  }

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(address)}`;
    const res = await fetch(url, {
      headers: {
        // Nominatim requires a UA. Keep this honest and contactable so
        // they can reach us if usage spikes.
        'User-Agent': 'TradePals iOS / rafael.jvj22@gmail.com',
        Accept: 'application/json',
      },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as Array<{ lat: string; lon: string }>;
    if (!json.length) return null;

    const coord: GeoCoord = {
      lat: parseFloat(json[0].lat),
      lng: parseFloat(json[0].lon),
    };
    if (Number.isNaN(coord.lat) || Number.isNaN(coord.lng)) return null;

    inMemoryCache.set(key, coord);
    persisted[key] = coord;
    // Fire-and-forget the persistent write — the next render should not
    // wait on AsyncStorage for the in-memory cache hit it just got.
    savePersistentCache();
    return coord;
  } catch {
    return null;
  }
}
