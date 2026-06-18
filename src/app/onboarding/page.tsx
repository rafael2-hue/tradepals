"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { completeProfile } from "@/app/auth/actions";
import { signOut } from "@/app/dashboard/actions";

/**
 * Complete-profile step (WEB-32). Reached when a signed-in user has no
 * electricians row yet (rare — most arrive with signup/social metadata).
 */
export default function OnboardingPage() {
  const router = useRouter();
  const [businessName, setBusinessName] = useState("");
  const [contactName, setContactName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const { error } = await completeProfile(businessName, contactName);
    if (error) {
      setError(error);
      setLoading(false);
      return;
    }
    router.replace("/dashboard");
    router.refresh();
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-5 py-12">
      <section className="w-full max-w-sm rounded-[26px] border border-line bg-paper p-8 shadow-soft sm:p-10">
        <h1 className="text-[24px] font-medium tracking-[-0.02em] text-ink">Finish setting up</h1>
        <p className="mt-1.5 text-[15px] text-muted">Tell us your business name to get started.</p>

        <form onSubmit={onSubmit} className="mt-7 flex flex-col gap-3.5">
          <input
            required
            value={businessName}
            onChange={(e) => setBusinessName(e.target.value)}
            placeholder="Business name"
            className="h-[50px] rounded-2xl border border-line bg-canvas px-4 text-[16px] text-ink outline-none focus:border-brand-400 focus:bg-paper"
          />
          <input
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            placeholder="Your name"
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
            {loading ? "Saving…" : "Continue"}
          </button>
        </form>

        <form action={signOut} className="mt-5 text-center">
          <button type="submit" className="text-[13px] text-faint hover:text-ink">
            Sign out
          </button>
        </form>
      </section>
    </main>
  );
}
