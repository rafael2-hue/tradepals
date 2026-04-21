export function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Format a number as GBP currency with £ prefix and 2 decimal places.
 *   854.9     → "£854.90"
 *   1200      → "£1,200.00"
 *   1234.567  → "£1,234.57"
 */
export function formatGBP(amount: number): string {
  return `\u00A3${amount.toLocaleString('en-GB', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * SPT-60 — compact inline "Min £X — Max £Y" label for AI estimate ranges
 * in list rows and reference lines (where the full EstimateRangeBar with
 * overlines + caption would be too heavy). Keeps the min/max framing so
 * the reader understands it's a range, not a single price.
 */
export function formatGBPRange(low: number, high: number): string {
  return `Min ${formatGBP(low)} \u2014 Max ${formatGBP(high)}`;
}

export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes.buffer;
}
