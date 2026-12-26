"use server";

import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";

/** Calls the `billing` edge function as the signed-in person (it checks who may do what). */
async function billing<T>(body: Record<string, unknown>): Promise<{ data: T | null; error: string | null }> {
  const supabase = await createClient();
  const { data, error } = await supabase.functions.invoke("billing", { body });
  if (!error) return { data: data as T, error: null };
  let message: string | undefined;
  const res = (error as { context?: unknown }).context;
  if (res instanceof Response) {
    message = ((await res.clone().json().catch(() => null)) as { error?: string } | null)?.error;
  }
  return { data: null, error: message ?? "Couldn't reach billing just now. Try again in a moment." };
}

async function origin(): Promise<string> {
  const h = await headers();
  const host = h.get("host") ?? "";
  return `${host.startsWith("localhost") ? "http" : "https"}://${host}`;
}

export type Plan = { amountPence: number; plusVat: boolean; trialDays: number; needsCard: boolean };

/** The price and trial, straight from Stripe. */
export async function getPlan(): Promise<{ data: Plan | null; error: string | null }> {
  return billing<Plan>({ action: "plan" });
}

/** Opens Stripe Checkout. `already` = they turned out to be subscribed, so just go in. */
export async function startCheckout(next: string | null) {
  return billing<{ url?: string; already?: boolean }>({ action: "checkout", next, origin: await origin() });
}

/** Stripe's customer portal: change card, see invoices, cancel. */
export async function openPortal() {
  return billing<{ url: string }>({ action: "portal", origin: await origin() });
}

/** Back from Checkout: is the subscription on? Reads Stripe, so it doesn't wait for the webhook. */
export async function confirmCheckout(sessionId: string) {
  return billing<{ complete: boolean; status?: string }>({ action: "confirm", sessionId });
}
