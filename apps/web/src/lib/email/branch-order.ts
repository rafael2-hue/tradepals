import { C, esc, shell, brandFooter } from "./shared";
import { collectLabel, itemLine, type OrderItem } from "@/lib/branch-orders";

/**
 * The email a branch gets for a new collection order (founder, 14 Oct 2026) — and again,
 * marked "Not seen yet", when the electrician nudges. A pick list the counter can work
 * from as it is: the reference, who's collecting and when, and every line. No link to
 * the board (its address is private to the branch's counter).
 */
export function branchOrderEmail(o: {
  branchName: string;
  ref: string;
  business: string;
  name: string;
  phone: string;
  tradeAccount: string;
  collectAt: string | null;
  items: OrderItem[];
  note: string;
  nudge?: boolean;
}): { subject: string; html: string } {
  const when = collectLabel(o.collectAt);
  const who = o.business || o.name || "An electrician";
  const subject = `${o.nudge ? "Not seen yet: " : ""}Order ${o.ref} · ${who} · collect ${when}`;
  const rows = o.items
    .map(
      (i) =>
        `<tr><td style="padding:8px 0;border-bottom:1px solid ${C.line};font-size:15px;color:${C.ink};">${esc(itemLine(i))}</td></tr>`,
    )
    .join("");
  const detail = (label: string, value: string) =>
    value
      ? `<p style="margin:0 0 4px;font-size:14px;color:${C.body};"><span style="color:${C.muted};">${esc(label)}</span>&nbsp; ${esc(value)}</p>`
      : "";
  const html = shell(`
    ${o.nudge ? `<p style="margin:0 0 12px;font-size:13px;font-weight:600;color:#B42318;">This order hasn't been picked up on the board yet.</p>` : ""}
    <p style="margin:0;font-size:13px;color:${C.muted};">${esc(o.branchName)} · order for collection</p>
    <h1 style="margin:6px 0 4px;font-size:28px;line-height:34px;color:${C.ink};">${esc(o.ref)}</h1>
    <p style="margin:0 0 20px;font-size:16px;color:${C.bodyStrong};">Collect: <strong>${esc(when)}</strong></p>
    ${detail("From", who)}
    ${o.business && o.name ? detail("Name", o.name) : ""}
    ${detail("Phone", o.phone)}
    ${detail("Trade account", o.tradeAccount)}
    <table role="presentation" style="width:100%;border-collapse:collapse;margin:20px 0 8px;">${rows}</table>
    ${o.note ? `<p style="margin:16px 0 0;padding:12px 14px;background:${C.fill};border-radius:10px;font-size:14px;color:${C.bodyStrong};">${esc(o.note)}</p>` : ""}
    <p style="margin:20px 0 0;font-size:13px;color:${C.muted};">Mark it on your TradePals board as you go: Got it, then Ready. The electrician sees each step.</p>
    ${brandFooter()}
  `);
  return { subject, html };
}
