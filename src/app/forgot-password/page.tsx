"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const supabase = createClient();
    // Route the reset link through /auth/callback so the PKCE code is exchanged
    // for a recovery session before landing on the set-password screen.
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/auth/reset`,
    });
    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }
    setSent(true);
    setLoading(false);
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-5 py-12">
      <section className="w-full max-w-sm rounded-[26px] border border-line bg-paper p-8 shadow-soft sm:p-10">
        <h1 className="text-[24px] font-medium tracking-[-0.02em] text-ink">Reset password</h1>

        {sent ? (
          <p className="mt-3 text-[15px] text-muted">
            If an account exists for <span className="font-medium text-ink">{email}</span>, a reset
            link is on its way. Check your inbox.
          </p>
        ) : (
          <>
            <p className="mt-1.5 text-[15px] text-muted">
              Enter your email and we&apos;ll send a reset link.
            </p>
            <form onSubmit={onSubmit} className="mt-7 flex flex-col gap-3.5">
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@business.co.uk"
                className="h-[50px] rounded-2xl border border-line bg-canvas px-4 text-[16px] text-ink outline-none focus:border-brand-400 focus:bg-paper"
              />
              {error ? (
                <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-[13px] text-red-600">{error}</p>
              ) : null}
              <button
                type="submit"
                disabled={loading}
                className="mt-1 inline-flex h-[52px] items-center justify-center rounded-full bg-brand-500 text-[16px] font-medium text-white shadow-soft transition-colors hover:bg-brand-600 disabled:opacity-60"
              >
                {loading ? "Sending…" : "Send reset link"}
              </button>
            </form>
          </>
        )}

        <Link href="/login" className="mt-6 inline-block text-[14px] text-brand-600 hover:underline">
          Back to sign in
        </Link>
      </section>
    </main>
  );
}
