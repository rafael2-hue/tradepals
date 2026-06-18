"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { bootstrapAccount } from "@/app/auth/actions";
import OAuthButtons from "@/components/dashboard/OAuthButtons";

export default function SignupPage() {
  const router = useRouter();
  const [businessName, setBusinessName] = useState("");
  const [contactName, setContactName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [checkEmail, setCheckEmail] = useState(false);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const supabase = createClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        // Stash the business + contact name so account bootstrap can create the
        // profile after email confirmation, even though there's no session yet.
        data: { business_name: businessName.trim(), full_name: contactName.trim() },
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });

    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }

    // Email confirmation enabled → no session yet.
    if (!data.session) {
      setCheckEmail(true);
      setLoading(false);
      return;
    }

    await bootstrapAccount();
    router.replace("/dashboard");
    router.refresh();
  }

  if (checkEmail) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-canvas px-5 py-12">
        <section className="w-full max-w-sm rounded-[26px] border border-line bg-paper p-8 text-center shadow-soft sm:p-10">
          <h1 className="text-[24px] font-medium tracking-[-0.02em] text-ink">Check your email</h1>
          <p className="mt-2 text-[15px] text-muted">
            We sent a confirmation link to <span className="font-medium text-ink">{email}</span>.
            Click it to finish setting up your account.
          </p>
          <Link href="/login" className="mt-6 inline-block text-[14px] text-brand-600 hover:underline">
            Back to sign in
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-5 py-12">
      <section className="w-full max-w-sm rounded-[26px] border border-line bg-paper p-8 shadow-soft sm:p-10">
        <div className="flex flex-col items-center text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="TradePals" className="h-9 w-auto" />
          <h1 className="mt-7 text-[24px] font-medium tracking-[-0.02em] text-ink">
            Create your account
          </h1>
          <p className="mt-1.5 text-[15px] text-muted">Run your trade business from the desktop.</p>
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
            required
            value={businessName}
            onChange={(e) => setBusinessName(e.target.value)}
            placeholder="Business name"
            className="h-[50px] rounded-2xl border border-line bg-canvas px-4 text-[16px] text-ink outline-none focus:border-brand-400 focus:bg-paper"
          />
          <input
            required
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            placeholder="Your name"
            className="h-[50px] rounded-2xl border border-line bg-canvas px-4 text-[16px] text-ink outline-none focus:border-brand-400 focus:bg-paper"
          />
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
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password (min 6 characters)"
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
            {loading ? "Creating…" : "Create account"}
          </button>
        </form>

        <p className="mt-5 text-center text-[13px] text-faint">
          Already have an account?{" "}
          <Link href="/login" className="text-brand-600 hover:underline">
            Sign in
          </Link>
        </p>
      </section>
    </main>
  );
}
