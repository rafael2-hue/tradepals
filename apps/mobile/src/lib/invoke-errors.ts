// SPT-75 — Supabase's functions.invoke surfaces the generic
// "Edge Function returned a non-2xx status code" as error.message.
// The real error message from the edge function lives on
// error.context.response (a Response object) and has to be awaited.
// This helper does that read and falls back to the generic message.
//
// Usage:
//   const { data, error } = await supabase.functions.invoke('x', ...);
//   if (error) {
//     const real = await unwrapInvokeError(error);
//     console.error('[x] failed:', real);
//     return { ok: false, error: real };
//   }

export async function unwrapInvokeError(error: unknown): Promise<string> {
  const e = error as { message?: string; context?: { response?: Response } };
  const generic = e?.message ?? 'Unknown error';
  try {
    const res = e?.context?.response;
    if (!res) return generic;
    // Clone so we don't consume the body twice if the caller tries to read it.
    const body = await res.clone().json();
    if (body?.error) return String(body.error);
    if (body?.message) return String(body.message);
    return generic;
  } catch {
    return generic;
  }
}
