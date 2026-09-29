// SPT-274 — first unit tests on the repo. Picks the pure-function
// formatters from utils.ts as the lowest-risk starting point. As more
// tests land in follow-up tickets, they should go alongside their
// source file (e.g. src/lib/subscription.test.ts next to
// src/lib/subscription.ts).

import { formatGBP, formatGBPRange, generateUUID } from './utils';

describe('formatGBP', () => {
  it('formats whole numbers with 2dp', () => {
    expect(formatGBP(1200)).toBe('£1,200.00');
  });

  it('rounds 3dp to 2dp (banker-style via toLocaleString)', () => {
    expect(formatGBP(1234.567)).toBe('£1,234.57');
  });

  it('preserves 1dp by padding to 2dp', () => {
    expect(formatGBP(854.9)).toBe('£854.90');
  });

  it('formats zero', () => {
    expect(formatGBP(0)).toBe('£0.00');
  });

  it('formats values under £1', () => {
    expect(formatGBP(0.5)).toBe('£0.50');
  });

  it('handles values over a million with comma separators', () => {
    expect(formatGBP(1234567.89)).toBe('£1,234,567.89');
  });
});

describe('formatGBPRange', () => {
  it('wraps low/high with Min/Max labels and an em-dash', () => {
    expect(formatGBPRange(100, 250)).toBe('Min £100.00 — Max £250.00');
  });

  it('handles equal low and high (single-point estimate)', () => {
    expect(formatGBPRange(75, 75)).toBe('Min £75.00 — Max £75.00');
  });
});

describe('generateUUID', () => {
  it('returns a v4-shaped UUID', () => {
    const id = generateUUID();
    expect(id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  it('returns distinct values across calls', () => {
    // Bounded — Math.random collisions in a few-call window are
    // astronomically unlikely but not impossible. 100 calls is more
    // than enough to catch a broken implementation.
    const ids = new Set(Array.from({ length: 100 }, () => generateUUID()));
    expect(ids.size).toBe(100);
  });
});
