"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { CheckCircle } from "@/lib/icons";
import { createPass, passStatus } from "./actions";

const BTN =
  "inline-flex h-[56px] w-full items-center justify-center rounded-xl bg-ink text-[16px] font-semibold text-paper transition-opacity hover:opacity-90 disabled:opacity-60";

/** One pass at a time: make it, show the QR, watch for the sign-up, next person. */
export default function DoorPanel({ feeGbp }: { feeGbp: number }) {
  const [token, setToken] = useState<string | null>(null);
  const [svg, setSvg] = useState<string>("");
  const [joined, setJoined] = useState<string | null>(null);
  const [today, setToday] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Draw the QR for this pass.
  useEffect(() => {
    if (!token) return;
    const url = `${window.location.origin}/start/${token}`;
    QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M" }).then(setSvg);
  }, [token]);

  // Watch for it being used.
  useEffect(() => {
    if (!token || joined) return;
    const id = setInterval(async () => {
      const s = await passStatus(token);
      setToday(s.today);
      if (s.redeemed) setJoined(s.name || "They");
    }, 2500);
    return () => clearInterval(id);
  }, [token, joined]);

  async function next() {
    setBusy(true);
    setError(null);
    setJoined(null);
    setSvg("");
    const res = await createPass();
    setBusy(false);
    if (res.error) setError(res.error);
    setToken(res.token);
  }

  if (joined) {
    return (
      <div className="mx-auto flex max-w-sm flex-col items-center py-6 text-center">
        <CheckCircle weight="fill" className="h-16 w-16 text-ink" />
        <p className="mt-4 text-[22px] font-semibold tracking-[-0.02em] text-ink">{joined} is in</p>
        <p className="mt-1 text-[15px] text-muted">
          {today ? `${today} sign-up${today === 1 ? "" : "s"} today.` : "Signed up."}
        </p>
        <button type="button" onClick={next} disabled={busy} className={`${BTN} mt-8`}>
          Next person
        </button>
      </div>
    );
  }

  if (token) {
    return (
      <div className="mx-auto flex max-w-sm flex-col items-center py-2 text-center">
        <p className="text-[15px] text-muted">Ask them to scan this with their camera.</p>
        <div
          className="mt-4 w-full max-w-[320px] rounded-2xl bg-white p-4 shadow-soft"
          aria-label="Sign-up QR code"
          // eslint-disable-next-line react/no-danger -- SVG generated locally by the qrcode library
          dangerouslySetInnerHTML={{ __html: svg }}
        />
        <p className="mt-4 text-[13px] text-faint">Works once, for the next 2 hours. Waiting for them…</p>
        <button type="button" onClick={() => setToken(null)} className="mt-6 text-[14px] font-medium text-muted">
          Cancel
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-sm flex-col items-center py-6 text-center">
      <p className="text-[15px] text-muted">Take the £{feeGbp} on Square first.</p>
      <button type="button" onClick={next} disabled={busy} className={`${BTN} mt-6`}>
        {busy ? "Making a code…" : `£${feeGbp} taken: new sign-up`}
      </button>
      {error ? <p className="mt-4 text-[13px] text-red-600">{error}</p> : null}
    </div>
  );
}
