/**
 * Job notes are stored as a single string inside the quote JSONB (`quote.notes`
 * / `official_quote.notes`), with individual notes joined by the ␞ ASCII
 * record-separator (U+241E) so an array round-trips without a schema change.
 * This mirrors the app (sitepilot-mobile `storage.updateJobNotes` +
 * JobDetailScreen). Keep the delimiter identical so the app and web read each
 * other's notes (WEB-67).
 */
export const NOTE_DELIM = "␞";

export function splitNotes(raw: string | null | undefined): string[] {
  if (!raw || !raw.trim()) return [];
  return raw
    .split(NOTE_DELIM)
    .map((n) => n.trim())
    .filter((n) => n.length > 0);
}

export function joinNotes(notes: string[]): string {
  return notes
    .map((n) => n.trim())
    .filter((n) => n.length > 0)
    .join(NOTE_DELIM);
}
