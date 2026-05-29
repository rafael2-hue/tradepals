const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

function requireEnv() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error('SUPABASE_URL / SUPABASE_ANON_KEY not set');
  }
  return { url: SUPABASE_URL, key: SUPABASE_ANON_KEY };
}

const baseHeaders = () => {
  const { key } = requireEnv();
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
  } as const;
};

export async function selectOne<T>(
  table: string,
  filter: Record<string, string>,
  columns = '*',
): Promise<T | null> {
  const { url } = requireEnv();
  const query = new URLSearchParams({ select: columns });
  for (const [k, v] of Object.entries(filter)) query.set(k, `eq.${v}`);
  const res = await fetch(`${url}/rest/v1/${table}?${query.toString()}`, {
    headers: baseHeaders(),
    cache: 'no-store',
  });
  if (!res.ok) return null;
  const rows = (await res.json()) as T[];
  return rows[0] ?? null;
}

export async function callRpc<T>(
  fn: string,
  payload: Record<string, unknown>,
): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  const { url } = requireEnv();
  const res = await fetch(`${url}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: baseHeaders(),
    body: JSON.stringify(payload),
    cache: 'no-store',
  });
  // Some void-returning RPCs come back with a 2xx and an empty body —
  // JSON.parse('') would throw, so handle that case explicitly.
  const text = await res.text();
  if (!res.ok) return { ok: false, error: text || `rpc_${res.status}` };
  const data = (text ? JSON.parse(text) : null) as T;
  return { ok: true, data };
}

export async function callEdgeFn<T>(
  fn: string,
  payload: Record<string, unknown>,
): Promise<{ ok: true; data: T } | { ok: false; error: string; status: number }> {
  const { url } = requireEnv();
  const res = await fetch(`${url}/functions/v1/${fn}`, {
    method: 'POST',
    headers: baseHeaders(),
    body: JSON.stringify(payload),
    cache: 'no-store',
  });
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    const errMsg =
      (data && typeof data === 'object' && (data.error || data.message)) ||
      text ||
      `edge_${res.status}`;
    return { ok: false, error: String(errMsg), status: res.status };
  }
  return { ok: true, data: data as T };
}
