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
