"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import QRCode from "qrcode";
import { ArrowSquareOut, ChevronUp, Copy, CreditCard, Loader2, Plus, Receipt, X } from "@/lib/icons";
import { startCustomPayment } from "@/app/dashboard/invoices/actions";
import { toast } from "@/lib/toast";
import { Menu, MenuButton, MenuItems } from "./Menu";
import Button from "./Button";
import AmountInput from "./AmountInput";
import Tip from "./Tip";

/**
 * Take payment (founder, 10 Oct 2026) — at the foot of the sidebar and the phone menu.
 *
 *   [ Take payment | ⌃ ]
 *
 * The words open a new invoice to send. The arrow opens the custom payment: any amount,
 * paid by card on a Stripe page (startCustomPayment — a one-line invoice on a new job,
 * so it's marked paid and paid out like any invoice). The collapsed rail has no room
 * for the arrow, so its card icon offers both.
 */

const FIELD =
  "h-[42px] w-full rounded-lg border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-ink/40 focus:bg-paper";

const GBP = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" });

export default function TakePayment({ variant }: { variant: "sidebar" | "rail" | "menu" }) {
  const demo = usePathname()?.startsWith("/demo") ?? false;
  const [paying, setPaying] = useState(false);
  const take = () => setPaying(true);
  const big = variant === "menu";

  return (
    <>
      {variant === "rail" ? (
        <Menu className="mt-2">
          <MenuButton
            aria-label="Take payment"
            className="group/tip relative flex h-9 w-9 items-center justify-center rounded-full bg-paper text-ink transition-colors hover:bg-line data-[open]:bg-line"
          >
            <CreditCard size={18} weight="regular" />
            <Tip label="Take payment" side="right" />
          </MenuButton>
          {/* Portalled: the collapsed rail's transform would otherwise clip it. */}
          <MenuItems side="top" align="start" width={264} portal className="py-1.5">
            <WayToGetPaid
              icon={<Receipt className="h-4 w-4" />}
              title="Send an invoice"
              hint="Bill a customer for a job"
              href="/dashboard/invoices/new"
            />
            <WayToGetPaid
              icon={<CreditCard className="h-4 w-4" />}
              title="Custom payment"
              hint="Any amount, on Stripe"
              onClick={take}
            />
          </MenuItems>
        </Menu>
      ) : (
        <Menu
          className={`flex w-full items-stretch rounded-full bg-paper font-medium text-ink ${
            big ? "mt-6 h-12 text-[16px]" : "mt-3 h-10 text-[14px]"
          }`}
        >
          {/* The words: a new invoice. The label sits in the middle of the whole pill,
              not just its left part. */}
          <Link
            href="/dashboard/invoices/new"
            className={`flex min-w-0 flex-1 items-center justify-center rounded-l-full transition-colors hover:bg-line active:bg-line ${
              big ? "pl-12" : "pl-11"
            }`}
          >
            <span className="truncate">Take payment</span>
          </Link>
          <span aria-hidden className="my-2.5 w-px shrink-0 bg-ink/20" />
          <MenuButton
            aria-label="More payment options"
            className={`flex shrink-0 items-center justify-center rounded-r-full transition-colors hover:bg-line data-[open]:bg-line ${
              big ? "w-12" : "w-11"
            }`}
          >
            {(open) => <ChevronUp className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />}
          </MenuButton>
          <MenuItems side="top" align="start" width="100%" className="py-1.5">
            <WayToGetPaid
              icon={<CreditCard className="h-4 w-4" />}
              title="Custom payment"
              hint="Any amount, on Stripe"
              onClick={take}
            />
          </MenuItems>
        </Menu>
      )}
      {paying ? <CustomPaymentDialog demo={demo} onClose={() => setPaying(false)} /> : null}
    </>
  );
}

function WayToGetPaid({
  icon,
  title,
  hint,
  onClick,
  href,
}: {
  icon: React.ReactNode;
  title: string;
  hint: string;
  onClick?: () => void;
  href?: string;
}) {
  const inner = (
    <>
      <span className="mt-0.5 shrink-0 text-muted">{icon}</span>
      <span className="min-w-0">
        <span className="block text-[13px] font-medium text-ink">{title}</span>
        <span className="block text-[12px] font-normal text-faint">{hint}</span>
      </span>
    </>
  );
  const cls = "flex w-full items-start gap-3 px-4 py-2.5 text-left transition-colors hover:bg-canvas";
  return href ? (
    <Link href={href} role="menuitem" className={cls}>
      {inner}
    </Link>
  ) : (
    <button type="button" role="menuitem" onClick={onClick} className={cls}>
      {inner}
    </button>
  );
}

/**
 * The custom payment: an amount and what it's for (and, if wanted, who's paying), then
 * the Stripe payment page opens in a new tab — opened inside the tap, so it isn't
 * blocked, and pointed at the page once it's made. It also shows as a QR code, for the
 * customer to pay on their own phone, with its link to copy.
 */
function CustomPaymentDialog({ demo, onClose }: { demo: boolean; onClose: () => void }) {
  const [amount, setAmount] = useState(0);
  const [what, setWhat] = useState("");
  const [customer, setCustomer] = useState("");
  const [withCustomer, setWithCustomer] = useState(false);
  const [busy, setBusy] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [ready, setReady] = useState<{ url: string; qr: string; label: string; opened: boolean } | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  async function openPage() {
    if (busy || demo) return;
    if (!(amount >= 0.5)) {
      toast.error("Enter an amount of at least £0.50.");
      return;
    }
    setNeedsSetup(false);
    const win = window.open("", "_blank");
    win?.document.write(
      "<!doctype html><title>Opening…</title><body style='margin:0;font:14px -apple-system,system-ui,sans-serif;color:#555;display:flex;align-items:center;justify-content:center;height:100vh'>Opening the payment page…</body>",
    );
    setBusy(true);
    try {
      const res = await startCustomPayment({ amount, description: what, customerName: withCustomer ? customer : "" });
      if (!res.ok) {
        win?.close();
        if (res.code === "payouts_not_ready") setNeedsSetup(true);
        else toast.error(res.error);
        return;
      }
      if (win) win.location.href = res.url;
      const qr = await QRCode.toString(res.url, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
      setReady({ url: res.url, qr, label: `${GBP.format(amount)} · ${what.trim() || "Payment"}`, opened: Boolean(win) });
    } catch {
      win?.close();
      toast.error("Couldn't open a payment page just now. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch {
      toast.error("Couldn't copy the link.");
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Take payment">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={busy ? undefined : onClose} aria-hidden />
      <div className="relative z-[81] w-full max-w-[380px] rounded-2xl border border-line bg-paper p-5 shadow-lift">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[15px] font-semibold text-ink">{ready ? "Ready to pay" : "Take payment"}</p>
            <p className="mt-0.5 truncate text-[13px] text-muted">
              {ready ? ready.label : "Any amount, paid by card on a Stripe page."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close"
            className="-mr-1.5 -mt-1.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-ink/5 hover:text-ink disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {ready ? (
          <>
            <div
              aria-label="QR code for the payment page"
              role="img"
              className="mx-auto mt-5 w-[168px] rounded-lg bg-white p-2 [&_svg]:block [&_svg]:h-auto [&_svg]:w-full"
              dangerouslySetInnerHTML={{ __html: ready.qr }}
            />
            <p className="mt-3 text-center text-[12.5px] text-muted">
              {ready.opened ? "It's open in a new tab. " : ""}They can also scan this to pay on their phone.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <a href={ready.url} target="_blank" rel="noopener noreferrer" className="inline-flex h-7 items-center gap-1.5 rounded-md px-3 text-[12px] font-medium text-ink transition-colors hover:bg-ink/5">
                <ArrowSquareOut className="h-3.5 w-3.5" /> Open
              </a>
              <Button onClick={() => copy(ready.url)}>
                <Copy className="h-3.5 w-3.5" /> Copy link
              </Button>
              <Button variant="primary" onClick={onClose} className="ml-auto">
                Done
              </Button>
            </div>
            <p className="mt-3 text-[12px] text-faint">The job shows as paid when they&apos;ve paid.</p>
          </>
        ) : (
          <>
            <label className="mt-5 flex items-baseline gap-1 border-b border-line pb-2 focus-within:border-ink/40">
              <span className="text-[28px] font-semibold text-faint">£</span>
              <AmountInput
                autoFocus
                value={amount}
                onChange={setAmount}
                placeholder="0.00"
                aria-label="Amount"
                className="w-full min-w-0 bg-transparent text-[28px] font-semibold tabular-nums text-ink outline-none placeholder:text-faint"
              />
            </label>
            <label className="mt-4 flex flex-col gap-1.5">
              <span className="text-[12px] text-faint">What it&apos;s for</span>
              <input
                className={FIELD}
                value={what}
                onChange={(e) => setWhat(e.target.value)}
                placeholder="e.g. Callout, new socket"
                maxLength={120}
              />
            </label>
            {withCustomer ? (
              <label className="mt-3 flex flex-col gap-1.5">
                <span className="text-[12px] text-faint">Customer</span>
                <input
                  className={FIELD}
                  value={customer}
                  onChange={(e) => setCustomer(e.target.value)}
                  placeholder="Their name"
                  maxLength={120}
                  autoComplete="off"
                />
              </label>
            ) : (
              <button
                type="button"
                onClick={() => setWithCustomer(true)}
                className="-ml-1.5 mt-2 inline-flex items-center gap-1.5 rounded-full px-1.5 py-1 text-[13px] text-faint transition-colors hover:bg-ink/5 hover:text-ink"
              >
                <Plus className="h-3.5 w-3.5" /> Add customer
              </button>
            )}

            {needsSetup ? (
              <p className="mt-4 text-[13px] text-muted">
                Card payments aren&apos;t set up yet.{" "}
                <Link href="/dashboard/settings/billing" onClick={onClose} className="font-medium text-ink underline underline-offset-2">
                  Set them up
                </Link>
              </p>
            ) : demo ? (
              <p className="mt-4 text-[12.5px] text-faint">Demo: nothing is charged. In your account this opens a Stripe page for the amount.</p>
            ) : null}

            <div className="mt-5 flex justify-end gap-2">
              <Button onClick={onClose} disabled={busy}>
                Cancel
              </Button>
              <Button variant="primary" onClick={openPage} disabled={busy || demo}>
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                {busy ? "Opening…" : "Open payment page"}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
