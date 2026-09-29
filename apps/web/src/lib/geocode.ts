import "server-only";

/**
 * Server-side forward geocoding via the Mapbox Geocoding API (WEB-215).
 * Used to backfill coordinates for jobs whose address was free-typed and saved
 * with NULL customer_lat/customer_lng (so the location map can render). Reuses
 * the same public token as the address autocomplete — do NOT hand-roll geocoding.
 */
const TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN || "";

export async function geocodeAddress(
  address: string,
): Promise<{ lat: number; lng: number } | null> {
  const q = address.trim();
  if (!TOKEN || !q) return null;

  const url =
    `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(q)}.json` +
    `?access_token=${TOKEN}&country=gb&types=address&autocomplete=false&limit=1`;

  try {
    // Cache results for a day — the same address geocodes to the same point, so
    // repeated renders before the coords are persisted don't re-hit Mapbox.
    const res = await fetch(url, { next: { revalidate: 86400 } });
    if (!res.ok) return null;
    const data = (await res.json()) as { features?: Array<{ center?: [number, number] }> };
    const center = data?.features?.[0]?.center; // [lng, lat]
    if (!Array.isArray(center) || center.length < 2) return null;
    const lng = Number(center[0]);
    const lat = Number(center[1]);
    return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
  } catch {
    return null;
  }
}
