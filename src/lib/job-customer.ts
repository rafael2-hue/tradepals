/**
 * Resolve a job's customer identity (WEB-59).
 *
 * The app's source of truth for the customer name is `jobs.quote.customer_name`
 * (a field *inside* the `quote` JSONB) — every app surface reads it that way
 * (e.g. JobsListScreen / HomeScreen → `item.quote.customer_name`). The web data
 * layer historically read the top-level `jobs.customer_name` column, which is
 * null for self-quote / AI-generated jobs, so it rendered "Unnamed". Resolve the
 * name like the app does: prefer the post-visit official quote, then the estimate
 * quote, then the top-level column.
 *
 * Prod check (project rlvypiebdocvcqitdcmf, 2026-06-18): of 54 quoted jobs,
 * 53 carry `quote.customer_name` and 6 have a name ONLY in the quote JSON, while
 * top-level `customer_name` matches the quote name wherever both exist (so this
 * never overwrites an existing name — it only fills the gaps). `customer_phone`
 * and `customer_email` are always populated top-level when known (0 live only in
 * the quote JSON), so those stay top-level-first with a quote fallback purely for
 * forward-compat with self-quote flows.
 */

type QuoteLike =
  | {
      customer_name?: string | null;
      customer_phone?: string | null;
      customer_email?: string | null;
    }
  | null
  | undefined;

export type JobCustomerFields = {
  customer_name?: string | null;
  customer_phone?: string | null;
  customer_email?: string | null;
  quote?: QuoteLike;
  official_quote?: QuoteLike;
};

/** Trim and treat empty/whitespace-only as absent. */
const clean = (v: string | null | undefined): string | null => {
  const t = typeof v === "string" ? v.trim() : "";
  return t.length > 0 ? t : null;
};

/** Customer name as the app shows it: official quote → estimate quote → column. */
export function resolveCustomerName(j: JobCustomerFields, fallback = "Unnamed"): string {
  return (
    clean(j.official_quote?.customer_name) ??
    clean(j.quote?.customer_name) ??
    clean(j.customer_name) ??
    fallback
  );
}

/** Customer phone: top-level column (the complete source) → quote JSON fallback. */
export function resolveCustomerPhone(j: JobCustomerFields): string | null {
  return clean(j.customer_phone) ?? clean(j.quote?.customer_phone) ?? clean(j.official_quote?.customer_phone);
}

/** Customer email: top-level column → quote JSON fallback. */
export function resolveCustomerEmail(j: JobCustomerFields): string | null {
  return clean(j.customer_email) ?? clean(j.quote?.customer_email) ?? clean(j.official_quote?.customer_email);
}
