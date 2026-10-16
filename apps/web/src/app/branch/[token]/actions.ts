"use server";

import { after } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { rateLimit } from "@/lib/rate-limit";
import { cleanItems, type OrderItem, type OrderStatus } from "@/lib/branch-orders";
import { sendEmail } from "@/lib/email/send";
import { orderUpdateEmail } from "@/lib/email/order-update";
import { WEB_APP_URL } from "@/lib/email/shared";

/**
 * The branch board's two calls (founder, 14 Oct 2026). Nobody signs in at the counter:
 * the board's private link is the key, checked inside the database functions
 * `branch_board` and `branch_set_order_status` (mobile repo migration
 * 20261014120000_branch_orders.sql), which only ever touch that one branch.
 */

export type BoardOrder = {
  id: string;
  ref: string;
  job_id: string | null;
  items: OrderItem[];
  collect_at: string | null;
  note: string | null;
  contact: { business?: string; name?: string; phone?: string; trade_account?: string } | null;
  status: OrderStatus;
  branch_note: string | null;
  created_at: string;
  seen_at: string | null;
  ready_at: string | null;
  collected_at: string | null;
  nudged_at: string | null;
};

export type UpcomingJob = {
  job_id: string;
  when: string | null;
  status: string;
  title: string;
  business: string;
  parts: OrderItem[];
  ordered: boolean;
};

/** This month's sign-ups credited to one of the counter team ("" = no one named). */
export type Signup = { name: string; joined: number; ordered: number };

export type BoardData = {
  branch: {
    id: string;
    name: string;
    wholesaler: string | null;
    phone: string | null;
    opens_at: string;
    closes_at: string;
    staff: string[];
  };
  orders: BoardOrder[];
  upcoming: UpcomingJob[];
  signups: Signup[];
};

const tokenOk = (t: string) => typeof t === "string" && /^[a-f0-9]{32,128}$/.test(t);

/** No session, ever: whoever last signed in on the counter computer can't change what the board sees. */
function boardClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function loadBoard(token: string): Promise<BoardData | null> {
  if (!tokenOk(token)) return null;
  const supabase = boardClient();
  const { data, error } = await supabase.rpc("branch_board", { p_token: token });
  if (error || !data) return null;
  const d = data as BoardData;
  return { ...d, branch: { ...d.branch, staff: d.branch.staff ?? [] }, signups: d.signups ?? [] };
}

export async function setOrderStatus(
  token: string,
  orderId: string,
  status: "seen" | "ready" | "missing" | "collected",
  note?: string,
): Promise<{ ok: true; order: BoardOrder } | { ok: false; error: string }> {
  if (!tokenOk(token)) return { ok: false, error: "This board link isn't valid." };
  if (!rateLimit(`board:${token.slice(0, 16)}`, 120, 60 * 1000).ok) return { ok: false, error: "Too many taps. Wait a moment." };
  const supabase = boardClient();
  const { data, error } = await supabase.rpc("branch_set_order_status", {
    p_token: token,
    p_order: orderId,
    p_status: status,
    p_note: note ?? null,
  });
  if (error || !data) return { ok: false, error: error?.message?.includes("not found") ? "That order has been cancelled." : "Couldn't update the order. Try again." };
  // Who to tell, from the database: kept here on the server, never sent to the counter.
  const { notify, ...order } = data as BoardOrder & { notify?: Notify };
  if ((status === "ready" || status === "missing") && notify?.email) {
    // Ready or Part missing reaches the electrician by email too, so they hear it in the
    // van. Sent once the counter's tap has its answer; a failed email never undoes the tap.
    after(() => emailElectrician(status, order as BoardOrder, notify));
  }
  return { ok: true, order: order as BoardOrder };
}

type Notify = {
  email: string | null;
  branch: string;
  branch_code: string;
  branch_phone: string | null;
  branch_email: string | null;
};

async function emailElectrician(status: "ready" | "missing", o: BoardOrder, n: Notify) {
  if (!n.email) return;
  const mail = orderUpdateEmail({
    status,
    branchName: n.branch,
    branchPhone: n.branch_phone,
    ref: o.ref,
    collectAt: o.collect_at,
    items: cleanItems(o.items),
    note: o.branch_note,
    link: o.job_id ? `${WEB_APP_URL}/dashboard/jobs/${o.job_id}` : `${WEB_APP_URL}/dashboard/branch/${n.branch_code}`,
    repliesToBranch: !!n.branch_email,
  });
  // Replies go to the branch, which is who they'd want to answer.
  const sent = await sendEmail({ to: n.email, subject: mail.subject, html: mail.html, replyTo: n.branch_email || undefined });
  if (!sent.ok) console.error("[setOrderStatus] email:", sent.error);
}
