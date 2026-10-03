"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { claimPass, resendDoorCode, startDoorSignup, verifyDoorSignup } from "../actions";

const FIELD =
  "h-[54px] w-full rounded-xl border border-line bg-canvas px-4 text-[16px] text-ink outline-none transition-colors focus:border-ink/40 focus:bg-paper";
const BTN =
  "inline-flex h-[54px] w-full items-center justify-center rounded-xl bg-ink text-[16px] font-semibold text-paper transition-opacity hover:opacity-90 disabled:opacity-60";

/** Name and email, then the emailed code, then Capture. Built for a phone at the door. */
export default function StartForm({ token, signedInAs }: { token: string; signedInAs: string | null }) {
  const router = useRouter();
  const [step, setStep] = useState<"details" | "code">("details");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resent, setResent] = useState(false);

  const done = () => {
    router.replace("/dashboard/capture");
    router.refresh();
  };

  if (signedInAs) {
    return (
      <div>
        <h1 className="text-[28px] font-semibold tracking-[-0.02em] text-ink">Welcome to TradePals</h1>
        <p className="mt-2 text-[15px] text-muted">You&apos;re signed in as {signedInAs}.</p>
        {error ? <p className="mt-4 rounded-xl bg-red-50 px-3.5 py-2.5 text-[13px] text-red-600">{error}</p> : null}
        <button
          type="button"
          disabled={busy}
          className={`${BTN} mt-7`}
          onClick={async () => {
            setBusy(true);
            const res = await claimPass(token);
            if (res.error) {
              setError(res.error);
              setBusy(false);
            } else done();
          }}
        >
          {busy ? "One moment…" : "Open Capture"}
        </button>
      </div>
    );
  }

  if (step === "code") {
    return (
      <div>
        <h1 className="text-[28px] font-semibold tracking-[-0.02em] text-ink">Check your email</h1>
        <p className="mt-2 text-[15px] text-muted">
          Enter the 6-digit code we sent to <span className="font-medium text-ink">{email}</span>.
        </p>
        <form
          className="mt-7 flex flex-col gap-3.5"
          onSubmit={async (e) => {
            e.preventDefault();
            setError(null);
            setBusy(true);
            const res = await verifyDoorSignup(email, code, token);
            if (res.error) {
              setError(res.error);
              setBusy(false);
            } else done();
          }}
        >
          <input
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            placeholder="••••••"
            className={`${FIELD} text-center text-[26px] font-medium tracking-[0.5em]`}
          />
          {error ? <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-[13px] text-red-600">{error}</p> : null}
          <button type="submit" disabled={busy || code.length < 6} className={BTN}>
            {busy ? "Checking…" : "Open Capture"}
          </button>
        </form>
        <div className="mt-5 flex items-center justify-between text-[14px]">
          <button type="button" className="text-muted" onClick={() => setStep("details")}>
            Back
          </button>
          <button
            type="button"
            className="font-medium text-ink"
            onClick={async () => {
              await resendDoorCode(email);
              setResent(true);
            }}
          >
            {resent ? "Code resent" : "Resend code"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-[28px] font-semibold tracking-[-0.02em] text-ink">Welcome to TradePals</h1>
      <p className="mt-2 text-[15px] text-muted">Your name and email, and you&apos;re in Capture.</p>
      <form
        className="mt-7 flex flex-col gap-3.5"
        onSubmit={async (e) => {
          e.preventDefault();
          setError(null);
          setBusy(true);
          const res = await startDoorSignup({ name, email, token });
          if (res.error) {
            setError(res.error);
            setBusy(false);
            return;
          }
          if (res.done) return done();
          setBusy(false);
          setStep("code");
        }}
      >
        <input
          required
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your name"
          className={FIELD}
        />
        <input
          required
          type="email"
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          className={FIELD}
        />
        {error ? <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-[13px] text-red-600">{error}</p> : null}
        <button type="submit" disabled={busy} className={BTN}>
          {busy ? "Sending code…" : "Continue"}
        </button>
      </form>
    </div>
  );
}
