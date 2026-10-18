"use server";

import { headers } from "next/headers";
import { aiReady, readPasted, readPdfPages, readRows, tidyCategories, type PartResult } from "@/lib/import/ai";

/**
 * The import's server side: each call reads one part of a price list with the AI. The
 * browser does the splitting (so no request nears Vercel's 4.5 MB cap) and calls these
 * a few at a time, which is also what drives the progress bar.
 */

// Best-effort brake on a public page that spends AI credit: per server instance, per IP.
// A real per-account limit arrives with accounts.
const WINDOW_MS = 60 * 60 * 1000;
const MAX_PARTS_PER_WINDOW = 400;
const seen = new Map<string, { n: number; since: number }>();

async function allowed(): Promise<boolean> {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
  const now = Date.now();
  const s = seen.get(ip);
  if (!s || now - s.since > WINDOW_MS) {
    seen.set(ip, { n: 1, since: now });
    return true;
  }
  s.n++;
  return s.n <= MAX_PARTS_PER_WINDOW;
}

const short = (s: unknown, max: number) => (typeof s === "string" ? s.slice(0, max) : "");

export async function importStatus(): Promise<{ ai: boolean }> {
  return { ai: aiReady() };
}

export async function readRowsPart(input: { text: string; where: string }): Promise<PartResult> {
  if (typeof input?.text !== "string" || !input.text.trim() || input.text.length > 600_000) return { ok: false, reason: "failed" };
  if (!(await allowed())) return { ok: false, reason: "busy" };
  return readRows(input.text, short(input.where, 300));
}

export async function readPdfPart(input: { base64: string; where: string }): Promise<PartResult> {
  if (typeof input?.base64 !== "string" || !input.base64 || input.base64.length > 3_600_000) return { ok: false, reason: "failed" };
  if (!(await allowed())) return { ok: false, reason: "busy" };
  return readPdfPages(input.base64, short(input.where, 300));
}

export async function readPastedPart(input: { text: string; where: string }): Promise<PartResult> {
  if (typeof input?.text !== "string" || !input.text.trim() || input.text.length > 300_000) return { ok: false, reason: "failed" };
  if (!(await allowed())) return { ok: false, reason: "busy" };
  return readPasted(input.text, short(input.where, 300));
}

export async function tidyPart(list: { category: string; subcategory: string | null; products: number }[]) {
  if (!Array.isArray(list) || list.length > 2000) return null;
  const clean = list.map((c) => ({ category: short(c.category, 120), subcategory: c.subcategory ? short(c.subcategory, 120) : null, products: Number(c.products) || 0 }));
  return tidyCategories(clean);
}
