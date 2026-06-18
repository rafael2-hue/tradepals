"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/**
 * Developer portal key management (SPT-406).
 *
 * These proxy the `api-keys` edge function under the signed-in electrician's
 * own session, so the function derives the account from the verified JWT (never
 * the body) — same WEB-10 discipline as the rest of the app. Minting + revoking
 * must go through the function: the raw secret is generated server-side and the
 * api_keys table has no client insert/update policy.
 */

async function authed() {
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.user) return null;
  return { supabase, token: session.access_token };
}

export type CreateKeyResult =
  | { ok: true; key: string; key_prefix: string; scopes: string[] }
  | { ok: false; error: string };

export async function createApiKey(name: string, scopes: string[]): Promise<CreateKeyResult> {
  const a = await authed();
  if (!a) return { ok: false, error: "Not signed in" };

  const { data, error } = await a.supabase.functions.invoke("api-keys", {
    body: { action: "create", name, scopes },
    headers: { Authorization: `Bearer ${a.token}` },
  });
  if (error) return { ok: false, error: "Couldn't create the key. Try again." };
  if (!data?.key) return { ok: false, error: data?.error ?? "Couldn't create the key." };

  revalidatePath("/dashboard/developers");
  return { ok: true, key: data.key, key_prefix: data.key_prefix, scopes: data.scopes };
}

export async function revokeApiKey(id: string): Promise<{ error: string | null }> {
  const a = await authed();
  if (!a) return { error: "Not signed in" };

  const { data, error } = await a.supabase.functions.invoke("api-keys", {
    body: { action: "revoke", id },
    headers: { Authorization: `Bearer ${a.token}` },
  });
  if (error) return { error: "Couldn't revoke the key. Try again." };
  if (data?.error) return { error: data.error };

  revalidatePath("/dashboard/developers");
  return { error: null };
}

export async function deleteApiKey(id: string): Promise<{ error: string | null }> {
  const a = await authed();
  if (!a) return { error: "Not signed in" };

  const { data, error } = await a.supabase.functions.invoke("api-keys", {
    body: { action: "delete", id },
    headers: { Authorization: `Bearer ${a.token}` },
  });
  if (error) return { error: "Couldn't delete the key. Try again." };
  if (data?.error) return { error: data.error };

  revalidatePath("/dashboard/developers");
  return { error: null };
}
