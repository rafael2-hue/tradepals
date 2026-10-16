"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth";
import { callGeminiJSON } from "@/lib/gemini";
import { rateLimit } from "@/lib/rate-limit";
import { sendEmail } from "@/lib/email/send";
import { branchOrderEmail } from "@/lib/email/branch-order";
import { canNudge, cleanItems, type OrderItem, type OrderStatus } from "@/lib/branch-orders";

/**
 * Branch orders, the electrician's side (founder, 14 Oct 2026): join a wholesaler
 * branch (the QR on the counter poster opens /dashboard/branch/<code>), order a job's
 * parts for collection there, nudge an order the counter hasn't picked up, cancel one.
 * The branch works orders on its board (/branch/<token>, app/branch). Tables + board
 * functions: mobile repo migration 20261014120000_branch_orders.sql — until it's
 * applied, every read here comes back empty and the job page shows nothing.
 */

export type Branch = {
  id: string;
  name: string;
  code: string;
  phone: string | null;
  opensAt: string;
  closesAt: string;
  /** The counter team's first names, for "Who told you about TradePals?". */
  staff: string[];
};

export type BranchLink = Branch & { tradeAccount: string; shareUpcoming: boolean };

export type JobOrder = {
  id: string;
  ref: string;
  status: OrderStatus;
  items: OrderItem[];
  collectAt: string | null;
  note: string;
  branchNote: string;
  createdAt: string;
  seenAt: string | null;
  readyAt: string | null;
  nudgedAt: string | null;
  branchName: string;
  branchPhone: string | null;
};

type BranchRow = {
  id: string;
  name: string;
  code: string;
  phone: string | null;
  opens_at: string;
  closes_at: string;
  active: boolean;
  staff: string[] | null;
};

const BRANCH_COLS = "id, name, code, phone, opens_at, closes_at, active, staff";

const toBranch = (b: BranchRow): Branch => ({
  id: b.id,
  name: b.name,
  code: b.code,
  phone: b.phone,
  opensAt: (b.opens_at || "07:00").slice(0, 5),
  closesAt: (b.closes_at || "17:00").slice(0, 5),
  staff: (b.staff ?? []).map((n) => String(n).trim()).filter(Boolean),
});

type OrderRow = {
  id: string;
  ref: string;
  status: OrderStatus;
  items: unknown;
  collect_at: string | null;
  note: string | null;
  branch_note: string | null;
  created_at: string;
  seen_at: string | null;
  ready_at: string | null;
  nudged_at: string | null;
  branches: { name: string; phone: string | null } | { name: string; phone: string | null }[] | null;
};

const ORDER_COLS =
  "id, ref, status, items, collect_at, note, branch_note, created_at, seen_at, ready_at, nudged_at, branches(name, phone)";

function toOrder(r: OrderRow): JobOrder {
  const b = Array.isArray(r.branches) ? r.branches[0] : r.branches;
  return {
    id: r.id,
    ref: r.ref,
    status: r.status,
    items: cleanItems(r.items),
    collectAt: r.collect_at,
    note: r.note ?? "",
    branchNote: r.branch_note ?? "",
    createdAt: r.created_at,
    seenAt: r.seen_at,
    readyAt: r.ready_at,
    nudgedAt: r.nudged_at,
    branchName: b?.name ?? "Your branch",
    branchPhone: b?.phone ?? null,
  };
}

/** The branches this account collects from (usually one). */
export async function listMyBranches(): Promise<BranchLink[]> {
  const { ctx } = await getAuthContext();
  if (!ctx) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("branch_customers")
    .select(`trade_account, share_upcoming, created_at, branches(${BRANCH_COLS})`)
    .eq("electrician_id", ctx.userId)
    .order("created_at", { ascending: false });
  if (error || !data) return [];
  const out: BranchLink[] = [];
  for (const r of data as unknown as { trade_account: string | null; share_upcoming: boolean; branches: BranchRow | BranchRow[] | null }[]) {
    const b = Array.isArray(r.branches) ? r.branches[0] : r.branches;
    if (b?.active) out.push({ ...toBranch(b), tradeAccount: r.trade_account ?? "", shareUpcoming: r.share_upcoming });
  }
  return out;
}

/** This job's orders, newest first. */
export async function getJobOrders(jobId: string): Promise<JobOrder[]> {
  const { ctx } = await getAuthContext();
  if (!ctx || !jobId) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("branch_orders")
    .select(ORDER_COLS)
    .eq("job_id", jobId)
    .eq("electrician_id", ctx.userId)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error || !data) return [];
  return (data as unknown as OrderRow[]).map(toOrder);
}

/** This account's recent orders, newest first: at one branch, or at all of them. */
export async function getMyOrders(branchId?: string): Promise<JobOrder[]> {
  const { ctx } = await getAuthContext();
  if (!ctx) return [];
  const supabase = await createClient();
  let query = supabase.from("branch_orders").select(ORDER_COLS).eq("electrician_id", ctx.userId);
  if (branchId) query = query.eq("branch_id", branchId);
  const { data, error } = await query.order("created_at", { ascending: false }).limit(20);
  if (error || !data) return [];
  return (data as unknown as OrderRow[]).map(toOrder);
}

/** The parts this electrician orders most (across their last 40 orders), with the
 *  quantity they last ordered: the catalogue's "Your usual", one tap to add again. */
export async function getUsualParts(): Promise<OrderItem[]> {
  const { ctx } = await getAuthContext();
  if (!ctx) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("branch_orders")
    .select("items")
    .eq("electrician_id", ctx.userId)
    .neq("status", "cancelled")
    .order("created_at", { ascending: false })
    .limit(40);
  if (error || !data) return [];
  const seen = new Map<string, { item: OrderItem; orders: number; first: number }>();
  (data as { items: unknown }[]).forEach((o, i) => {
    const inThisOrder = new Set<string>();
    for (const item of cleanItems(o.items)) {
      const key = item.name.toLowerCase();
      if (inThisOrder.has(key)) continue;
      inThisOrder.add(key);
      const had = seen.get(key);
      if (had) had.orders++;
      else seen.set(key, { item, orders: 1, first: i });
    }
  });
  return [...seen.values()]
    .sort((a, b) => b.orders - a.orders || a.first - b.first)
    .slice(0, 8)
    .map((v) => v.item);
}

// ── Joining a branch ──────────────────────────────────────────────────────────

/** A branch by its poster code, and this account's link to it if there is one. */
export async function getBranchForJoin(code: string): Promise<{ branch: Branch; link: BranchLink | null } | null> {
  const { ctx } = await getAuthContext();
  if (!ctx) return null;
  const clean = String(code || "").toLowerCase().trim();
  if (!/^[a-z0-9-]{3,40}$/.test(clean)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("branches").select(BRANCH_COLS).eq("code", clean).maybeSingle();
  if (error || !data || !(data as BranchRow).active) return null;
  const branch = toBranch(data as BranchRow);
  const links = await listMyBranches();
  return { branch, link: links.find((l) => l.id === branch.id) ?? null };
}

export async function saveBranchLink(input: {
  branchId: string;
  tradeAccount: string;
  shareUpcoming: boolean;
  /** Who on the counter told them about TradePals; only recorded when they first join. */
  referredBy?: string;
}): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "You're not signed in." };
  const supabase = await createClient();
  const fields = {
    trade_account: String(input.tradeAccount || "").trim().slice(0, 40) || null,
    share_upcoming: Boolean(input.shareUpcoming),
  };
  const { data: existing } = await supabase
    .from("branch_customers")
    .select("id")
    .eq("branch_id", input.branchId)
    .eq("electrician_id", ctx.userId)
    .maybeSingle();
  if (existing) {
    // The counter team's scores count who signed someone up, so that never changes later.
    const { error } = await supabase.from("branch_customers").update(fields).eq("id", (existing as { id: string }).id);
    if (error) return { error: "Couldn't save that. Try again." };
  } else {
    // Only a name the branch listed counts towards someone's score.
    const { data: b } = await supabase.from("branches").select("staff").eq("id", input.branchId).maybeSingle();
    const staff = ((b as { staff: string[] | null } | null)?.staff ?? []).map((n) => String(n).trim());
    const named = String(input.referredBy || "").trim();
    const { error } = await supabase.from("branch_customers").insert({
      ...fields,
      branch_id: input.branchId,
      electrician_id: ctx.userId,
      referred_by: staff.includes(named) ? named : null,
    });
    if (error) return { error: "Couldn't save that. Try again." };
  }
  revalidatePath("/dashboard/jobs", "layout");
  return { error: null };
}

export async function leaveBranch(branchId: string): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "You're not signed in." };
  const supabase = await createClient();
  const { error } = await supabase.from("branch_customers").delete().eq("branch_id", branchId).eq("electrician_id", ctx.userId);
  if (error) return { error: "Couldn't remove the branch. Try again." };
  revalidatePath("/dashboard/jobs", "layout");
  return { error: null };
}

// ── Ordering ──────────────────────────────────────────────────────────────────

/**
 * Parts the AI thinks the job needs. With nothing listed yet it drafts the list from
 * the job; otherwise it offers only what's commonly forgotten (glands, clips, tails…)
 * and not already there. Best effort: any failure is an empty list.
 */
export async function suggestParts(input: { title: string; description: string; items: OrderItem[] }): Promise<OrderItem[]> {
  const { ctx } = await getAuthContext();
  if (!ctx) return [];
  if (!rateLimit(`parts-ai:${ctx.userId}`, 20, 10 * 60 * 1000).ok) return [];
  const have = cleanItems(input.items);
  const job = [input.title, input.description].map((s) => String(s || "").trim().slice(0, 600)).filter(Boolean).join("\n");
  if (!job && !have.length) return [];
  const prompt = have.length
    ? `A UK electrician is ordering parts for this job from their wholesaler:
${job || "(no description)"}

Already on the order:
${have.map((i) => `- ${i.qty} × ${i.name}`).join("\n")}

List up to 5 parts they've probably forgotten that this job clearly needs (fixings, glands, clips, tails, earth clamps, labels, sleeving…). Never repeat anything already listed. If nothing's missing, return an empty list.
Return JSON only: {"parts":[{"name":"20mm stuffing gland","qty":4}]}. Names as a UK wholesaler would list them, with size or rating.`
    : `A UK electrician is about to order parts for this job from their wholesaler:
${job}

List the parts the job needs, up to 12, with sensible quantities. Only what this job clearly needs — no tools, no labour.
Return JSON only: {"parts":[{"name":"2.5mm² twin and earth (m)","qty":50}]}. Names as a UK wholesaler would list them, with size or rating.`;
  try {
    const out = await callGeminiJSON({ prompt });
    const known = new Set(have.map((i) => i.name.toLowerCase()));
    return cleanItems(out.parts)
      .filter((i) => !known.has(i.name.toLowerCase()))
      .slice(0, have.length ? 5 : 12);
  } catch {
    return [];
  }
}

export async function placeBranchOrder(input: {
  jobId: string | null;
  branchId: string;
  items: OrderItem[];
  collectAt: string | null;
  note: string;
}): Promise<{ ok: true; order: JobOrder; emailed: boolean } | { ok: false; error: string }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { ok: false, error: "You're not signed in." };
  if (!rateLimit(`branch-order:${ctx.userId}`, 20, 10 * 60 * 1000).ok) {
    return { ok: false, error: "That's a lot of orders in a short time. Try again in a few minutes." };
  }
  const items = cleanItems(input.items);
  if (!items.length) return { ok: false, error: "Add at least one part." };
  let collectAt: string | null = null;
  if (input.collectAt) {
    const t = Date.parse(input.collectAt);
    if (!Number.isFinite(t) || t < Date.now() - 60 * 60 * 1000) return { ok: false, error: "Pick a collection time that's still to come." };
    collectAt = new Date(t).toISOString();
  }
  const note = String(input.note || "").trim().slice(0, 500);

  const supabase = await createClient();
  // The branch must be one this account has joined; it supplies the trade account too.
  const { data: link } = await supabase
    .from("branch_customers")
    .select("trade_account, branches(id, name, phone, order_email, active)")
    .eq("branch_id", input.branchId)
    .eq("electrician_id", ctx.userId)
    .maybeSingle();
  const lb = link as unknown as {
    trade_account: string | null;
    branches: { id: string; name: string; phone: string | null; order_email: string | null; active: boolean } | null;
  } | null;
  const branch = lb?.branches;
  if (!branch?.active) return { ok: false, error: "Join the branch first, from the QR code at the counter." };

  const { data: me } = await supabase.from("electricians").select("business_name, contact_name, phone").eq("id", ctx.userId).maybeSingle();
  const contact = {
    business: (me?.business_name as string | null) || ctx.businessName || "",
    name: (me?.contact_name as string | null) || ctx.contactName || "",
    phone: (me?.phone as string | null) || "",
    trade_account: lb?.trade_account || "",
  };

  const row = {
    branch_id: branch.id,
    electrician_id: ctx.userId,
    job_id: input.jobId || null,
    items,
    collect_at: collectAt,
    note: note || null,
    contact,
  };
  let inserted = await supabase.from("branch_orders").insert(row).select(ORDER_COLS).single();
  // A six-character reference can, very rarely, already exist: one retry gets a new one.
  if (inserted.error?.code === "23505") inserted = await supabase.from("branch_orders").insert(row).select(ORDER_COLS).single();
  if (inserted.error || !inserted.data) {
    console.error("[placeBranchOrder]", inserted.error?.message);
    return { ok: false, error: "Couldn't send the order. Try again." };
  }
  const order = toOrder(inserted.data as unknown as OrderRow);

  let emailed = false;
  if (branch.order_email) {
    const mail = branchOrderEmail({
      branchName: branch.name,
      ref: order.ref,
      business: contact.business,
      name: contact.name,
      phone: contact.phone,
      tradeAccount: contact.trade_account,
      collectAt,
      items,
      note,
    });
    const sent = await sendEmail({ to: branch.order_email, subject: mail.subject, html: mail.html, replyTo: ctx.email || undefined });
    emailed = sent.ok;
    if (!sent.ok) console.error("[placeBranchOrder] email:", sent.error);
  }
  if (input.jobId) revalidatePath(`/dashboard/jobs/${input.jobId}`);
  return { ok: true, order, emailed };
}

/** Send the order to the branch again, marked "Not seen yet". */
export async function nudgeBranchOrder(orderId: string): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "You're not signed in." };
  const supabase = await createClient();
  const { data } = await supabase
    .from("branch_orders")
    .select("id, ref, status, items, collect_at, note, contact, created_at, nudged_at, branches(name, order_email)")
    .eq("id", orderId)
    .eq("electrician_id", ctx.userId)
    .maybeSingle();
  const o = data as unknown as {
    id: string;
    ref: string;
    status: string;
    items: unknown;
    collect_at: string | null;
    note: string | null;
    contact: Record<string, string> | null;
    created_at: string;
    nudged_at: string | null;
    branches: { name: string; order_email: string | null } | null;
  } | null;
  if (!o) return { error: "Couldn't find that order." };
  if (!canNudge(o)) return { error: o.status === "sent" ? "Give the branch a few more minutes." : "The branch already has it." };
  const { error } = await supabase.from("branch_orders").update({ nudged_at: new Date().toISOString() }).eq("id", o.id);
  if (error) return { error: "Couldn't nudge the branch. Try again." };
  if (o.branches?.order_email) {
    const mail = branchOrderEmail({
      branchName: o.branches.name,
      ref: o.ref,
      business: o.contact?.business ?? "",
      name: o.contact?.name ?? "",
      phone: o.contact?.phone ?? "",
      tradeAccount: o.contact?.trade_account ?? "",
      collectAt: o.collect_at,
      items: cleanItems(o.items),
      note: o.note ?? "",
      nudge: true,
    });
    await sendEmail({ to: o.branches.order_email, subject: mail.subject, html: mail.html, replyTo: ctx.email || undefined });
  }
  return { error: null };
}

export async function cancelBranchOrder(orderId: string): Promise<{ error: string | null }> {
  const { ctx } = await getAuthContext();
  if (!ctx) return { error: "You're not signed in." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("branch_orders")
    .update({ status: "cancelled" })
    .eq("id", orderId)
    .eq("electrician_id", ctx.userId)
    .in("status", ["sent", "seen", "missing", "ready"])
    .select("id");
  if (error || !data?.length) return { error: "Couldn't cancel that order." };
  return { error: null };
}
