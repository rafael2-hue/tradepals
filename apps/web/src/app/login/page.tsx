"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import AuthShell, { AuthLegal } from "@/components/auth/AuthShell";
import PasswordField from "@/components/auth/PasswordField";
import OAuthButtons from "@/components/dashboard/OAuthButtons";
import { createClient } from "@/lib/supabase/client";
import { bootstrapAccount } from "@/app/auth/actions";
import { safeNext, withNext } from "@/lib/next-path";

const FIELD =
  "h-[50px] w-full rounded-xl border border-line bg-canvas px-4 text-[15px] text-ink outline-none transition-colors focus:border-ink/40 focus:bg-paper";
const BTN =
  "mt-1 inline-flex h-[50px] w-full items-center justify-center rounded-xl bg-primary text-[15px] font-medium text-white transition-colors hover:bg-primary-hover disabled:opacity-60";

function LoginForm() {
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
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

    // The session is now valid regardless of what bootstrap does — never let a
    // bootstrap hiccup strand the button on "Signing in…" with no redirect.
    let needsProfile = false;
    try {
      needsProfile = (await bootstrapAccount()).needsProfile;
    } catch {
      needsProfile = false;
    }
    // Hard navigation so the browser leaves the login page immediately (fresh
    // server render with the new auth cookies) rather than holding the spinner
    // through a client-side transition.
    // `next` (set by the proxy) returns them to the page they asked for. Same-site
    // paths only, so the login page can't be used to send someone elsewhere.
    window.location.assign(needsProfile ? withNext("/onboarding", next) : (next ?? "/dashboard"));
  }

  return (
    <div>
      <h1 className="text-[26px] font-semibold tracking-[-0.02em] text-ink">Sign in</h1>
      <p className="mt-1.5 text-[14px] text-muted">Your TradePals business, on the big screen.</p>

      <div className="mt-7">
        <OAuthButtons next={next} />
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
          placeholder="you@yourcompany.co.uk"
          className={FIELD}
        />
        <div>
          <PasswordField
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
          />
          <div className="mt-2 text-right">
            <Link href="/forgot-password" className="text-[13px] text-muted hover:text-ink">
              Forgot password?
            </Link>
          </div>
        </div>

        {error ? (
          <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-[13px] text-red-600">{error}</p>
        ) : null}

        <button type="submit" disabled={loading} className={BTN}>
          {loading ? "Signing in…" : "Sign in"}
        </button>
      </form>

      <p className="mt-5 text-[13px] text-faint">
        New to TradePals?{" "}
        <Link href={withNext("/signup", next)} className="font-medium text-ink hover:underline">
          Create account
        </Link>
      </p>

      <AuthLegal />
    </div>
  );
}

export default function LoginPage() {
  return (
    <AuthShell>
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
