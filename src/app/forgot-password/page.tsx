"use client";

import { useState } from "react";
import Link from "next/link";
import AuthShell from "@/components/auth/AuthShell";
import { requestPasswordReset } from "./actions";

const FIELD =
  "h-[50px] w-full rounded-xl border border-line bg-canvas px-4 text-[15px] text-ink outline-none transition-colors focus:border-ink/40 focus:bg-paper";
const BTN =
  "mt-1 inline-flex h-[50px] w-full items-center justify-center rounded-xl bg-ink text-[15px] font-medium text-paper transition-colors hover:bg-ink-700 disabled:opacity-60";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    // WEB-53 — branded reset email via the send-password-reset edge fn (not Supabase's
    // generic default). The link still routes through /auth/callback → /auth/reset.
    const { error } = await requestPasswordReset(email, window.location.origin);
    if (error) {
      setError(error);
      setLoading(false);
      return;
    }
    setSent(true);
    setLoading(false);
  }

  return (
    <AuthShell>
      <div>
        <h1 className="text-[26px] font-semibold tracking-[-0.02em] text-ink">Reset password</h1>

        {sent ? (
          <p className="mt-3 text-[14px] text-muted">
            If an account exists for <span className="font-medium text-ink">{email}</span>, a reset
            link is on its way. Check your inbox.
          </p>
        ) : (
          <>
            <p className="mt-1.5 text-[14px] text-muted">
              Enter your email and we&apos;ll send a reset link.
            </p>
            <form onSubmit={onSubmit} className="mt-7 flex flex-col gap-3.5">
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@yourcompany.co.uk"
                className={FIELD}
              />
              {error ? (
                <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-[13px] text-red-600">{error}</p>
              ) : null}
              <button type="submit" disabled={loading} className={BTN}>
                {loading ? "Sending…" : "Send reset link"}
              </button>
            </form>
          </>
        )}

        <Link href="/login" className="mt-6 inline-block text-[14px] font-medium text-ink hover:underline">
          Back to sign in
        </Link>
      </div>
    </AuthShell>
  );
}
