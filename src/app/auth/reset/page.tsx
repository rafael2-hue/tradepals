"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

/**
 * Set a new password (WEB-32). Reached from the reset email via /auth/callback,
 * which establishes a recovery session first, so here we just update the user.
 */
export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    setError(null);
    setLoading(true);
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }
    router.replace("/dashboard");
    router.refresh();
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-5 py-12">
      <section className="w-full max-w-sm rounded-[26px] border border-line bg-paper p-8 shadow-soft sm:p-10">
        <h1 className="text-[24px] font-medium tracking-[-0.02em] text-ink">Set a new password</h1>
        <p className="mt-1.5 text-[15px] text-muted">Choose a new password for your account.</p>

        <form onSubmit={onSubmit} className="mt-7 flex flex-col gap-3.5">
          <input
            type="password"
            required
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="New password"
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
            {loading ? "Saving…" : "Save password"}
          </button>
        </form>
      </section>
    </main>
  );
}
