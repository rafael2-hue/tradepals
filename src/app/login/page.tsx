"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { bootstrapAccount } from "@/app/auth/actions";
import OAuthButtons from "@/components/dashboard/OAuthButtons";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(params.get("error"));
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

    const { needsProfile } = await bootstrapAccount();
    router.replace(needsProfile ? "/onboarding" : "/dashboard");
    router.refresh();
  }

  return (
    <section className="w-full max-w-sm rounded-[26px] border border-line bg-paper p-8 shadow-soft sm:p-10">
      <div className="flex flex-col items-center text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.svg" alt="TradePals" className="h-9 w-auto" />
        <h1 className="mt-7 text-[24px] font-medium tracking-[-0.02em] text-ink">Sign in</h1>
        <p className="mt-1.5 text-[15px] text-muted">Your TradePals business, on the big screen.</p>
      </div>

      <div className="mt-8">
        <OAuthButtons />
      </div>

      <div className="my-5 flex items-center gap-3 text-[12px] text-faint">
        <span className="h-px flex-1 bg-line" />
        or
        <span className="h-px flex-1 bg-line" />
      </div>

      <form onSubmit={onSubmit} className="flex flex-col gap-3.5">
        <input
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@business.co.uk"
          className="h-[50px] rounded-2xl border border-line bg-canvas px-4 text-[16px] text-ink outline-none focus:border-brand-400 focus:bg-paper"
        />
        <input
          type="password"
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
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
          {loading ? "Signing in…" : "Sign in"}
        </button>
      </form>

      <div className="mt-5 flex items-center justify-between text-[13px]">
        <Link href="/forgot-password" className="text-muted hover:text-ink">
          Forgot password?
        </Link>
        <Link href="/signup" className="text-brand-600 hover:underline">
          Create account
        </Link>
      </div>
    </section>
  );
}

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-5 py-12">
      <Suspense>
        <LoginForm />
      </Suspense>
    </main>
  );
}
