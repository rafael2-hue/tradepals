"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

/**
 * Sign-in for the Business Control Center (WEB-32).
 *
 * Same Supabase account as the phone app — an electrician signs in here with the
 * email + password they registered in the app and lands on their own data.
 * (Apple / Google / magic-link sign-in are a tracked follow-up; email + password
 * is the universal base for the scaffold.)
 */
export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }

    // Full navigation so the proxy + Server Components pick up the new session.
    router.replace("/dashboard");
    router.refresh();
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-5 py-12">
      <section className="w-full max-w-sm rounded-[26px] border border-line bg-paper p-8 shadow-soft sm:p-10">
        <div className="flex flex-col items-center text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="TradePals" className="h-9 w-auto" />
          <h1 className="mt-7 text-[24px] font-medium tracking-[-0.02em] text-ink">
            Sign in
          </h1>
          <p className="mt-1.5 text-[15px] text-muted">
            Your TradePals business, on the big screen.
          </p>
        </div>

        <form onSubmit={onSubmit} className="mt-8 flex flex-col gap-3.5">
          <label className="flex flex-col gap-1.5 text-left">
            <span className="text-[13px] font-medium text-muted">Email</span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-[50px] rounded-2xl border border-line bg-canvas px-4 text-[16px] text-ink outline-none transition-colors focus:border-brand-400 focus:bg-paper"
              placeholder="you@business.co.uk"
            />
          </label>

          <label className="flex flex-col gap-1.5 text-left">
            <span className="text-[13px] font-medium text-muted">Password</span>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-[50px] rounded-2xl border border-line bg-canvas px-4 text-[16px] text-ink outline-none transition-colors focus:border-brand-400 focus:bg-paper"
              placeholder="••••••••"
            />
          </label>

          {error ? (
            <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-[13px] text-red-600">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="mt-1 inline-flex h-[52px] items-center justify-center rounded-full bg-brand-500 text-[16px] font-medium tracking-tight text-white shadow-soft transition-colors duration-200 ease-out hover:bg-brand-600 disabled:opacity-60"
          >
            {loading ? "Signing in…" : "Sign in"}
          </button>
        </form>

        <p className="mt-6 text-center text-[13px] text-faint">
          New to TradePals?{" "}
          <Link href="/" className="text-brand-600 hover:underline">
            Get the app
          </Link>
        </p>
      </section>
    </main>
  );
}
