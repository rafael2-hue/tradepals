import { C, esc, shell, brandFooter, ctaButton } from "./shared";
import { collectLabel, itemLine, type OrderItem } from "@/lib/branch-orders";

/**
 * The email an electrician gets when the branch's counter taps Ready or Part missing
 * on their order (founder, 16 Oct 2026), so they hear it in the van, not only when they
 * next open TradePals. Short enough to read at a glance: what happened, the order
 * reference, the parts, and the branch's number.
 */
export function orderUpdateEmail(o: {
  status: "ready" | "missing";
  branchName: string;
  branchPhone: string | null;
  ref: string;
  collectAt: string | null;
  items: OrderItem[];
  note: string | null;
  link: string;
  /** Replies reach the branch (it has an order email), not TradePals support. */
  repliesToBranch: boolean;
}): { subject: string; html: string } {
  const ready = o.status === "ready";
  const subject = ready
    ? `Ready to collect: order ${o.ref} at ${o.branchName}`
    : `Part missing: order ${o.ref} at ${o.branchName}`;
  const rows = o.items
    .map(
      (i) =>
        `<tr><td style="padding:8px 0;border-bottom:1px solid ${C.line};font-size:15px;color:${C.ink};">${esc(itemLine(i))}</td></tr>`,
    )
    .join("");
  const when = o.collectAt ? collectLabel(o.collectAt) : "";
  const html = shell(`
    <p style="margin:0;font-size:13px;color:${C.muted};">${esc(o.branchName)} · order ${esc(o.ref)}</p>
    <h1 style="margin:6px 0 8px;font-size:26px;line-height:32px;color:${C.ink};">${ready ? "Your parts are ready" : "A part's missing"}</h1>
    ${
      ready
        ? `<p style="margin:0 0 20px;font-size:16px;color:${C.bodyStrong};">Picked and waiting at the counter${when ? `. You asked to collect <strong>${esc(when)}</strong>` : ""}.</p>`
        : `<p style="margin:0 0 20px;padding:12px 14px;background:${C.fill};border-radius:10px;font-size:15px;color:${C.bodyStrong};">${esc(o.note || "Some parts aren't in yet.")}</p>`
    }
    <table role="presentation" style="width:100%;border-collapse:collapse;margin:0 0 20px;">${rows}</table>
    ${o.branchPhone ? `<p style="margin:0 0 20px;font-size:14px;color:${C.body};">${esc(o.branchName)}: ${esc(o.branchPhone)}</p>` : ""}
    ${ctaButton(o.link, "See your order")}
    ${
      o.repliesToBranch
        ? `<hr style="border:none;border-top:1px solid ${C.line};margin:32px 0 20px;" />
    <p style="font-size:12px;color:${C.muted};line-height:18px;margin:0;">Reply to this email to reach ${esc(o.branchName)}.<br />Sent by TradePals for your branch.</p>`
        : brandFooter()
    }
  `);
  return { subject, html };
}
