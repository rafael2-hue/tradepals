"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import AuthShell from "@/components/auth/AuthShell";
import PasswordField from "@/components/auth/PasswordField";
import { createClient } from "@/lib/supabase/client";

const BTN =
  "mt-1 inline-flex h-[50px] w-full items-center justify-center rounded-xl bg-primary text-[15px] font-medium text-white transition-colors hover:bg-primary-hover disabled:opacity-60";

/**
 * Set a new password (WEB-32 / WEB-417). Reached from the reset email via
 * /auth/callback, which establishes a recovery session first, so here we just
 * update the user. Rendered on-brand through the shared 40/60 AuthShell.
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
    <AuthShell>
      <div>
        <h1 className="text-[26px] font-semibold tracking-[-0.02em] text-ink">Set a new password</h1>
        <p className="mt-1.5 text-[14px] text-muted">Choose a new password for your account.</p>

        <form onSubmit={onSubmit} className="mt-7 flex flex-col gap-3.5">
          <PasswordField
            required
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="New password (min 6 characters)"
          />
          {error ? (
            <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-[13px] text-red-600">{error}</p>
          ) : null}
          <button type="submit" disabled={loading} className={BTN}>
            {loading ? "Saving…" : "Save password"}
          </button>
        </form>
      </div>
    </AuthShell>
  );
}
