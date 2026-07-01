/**
 * Deep-merge a patch onto a base object (WEB-293) — nested plain objects merge
 * recursively; arrays and primitives replace. Lets SPARK change one field/section of a
 * large stored object (e.g. an official quote) without resending the whole thing.
 */
export function deepMerge<T extends Record<string, unknown>>(base: T, patch: Record<string, unknown>): T {
  const out: Record<string, unknown> = { ...base };
  for (const [k, v] of Object.entries(patch)) {
    const cur = out[k];
    const bothPlainObjects =
      v && typeof v === "object" && !Array.isArray(v) && cur && typeof cur === "object" && !Array.isArray(cur);
    out[k] = bothPlainObjects
      ? deepMerge(cur as Record<string, unknown>, v as Record<string, unknown>)
      : v;
  }
  return out as T;
}
