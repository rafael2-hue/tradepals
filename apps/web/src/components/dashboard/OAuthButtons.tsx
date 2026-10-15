"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { withNext } from "@/lib/next-path";

/**
 * Google + Apple sign-in for the control center (WEB-32). Redirects to the
 * provider, which returns to /auth/callback to exchange the code for a session.
 * Same Supabase project as the app, so it's the same account either way.
 */
export default function OAuthButtons({ next }: { next?: string | null }) {
  const [busy, setBusy] = useState<"google" | "apple" | null>(null);

  async function oauth(provider: "google" | "apple") {
    setBusy(provider);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        // `next` brings them back where they started, e.g. the branch a QR opened.
        redirectTo: `${window.location.origin}${withNext("/auth/callback", next)}`,
        // WEB-330 — Google silently reuses the browser's active Google session, so
        // after signing out you couldn't switch to a different Google account. Force
        // the account chooser every time. (Apple's flow has no equivalent param.)
        ...(provider === "google" ? { queryParams: { prompt: "select_account" } } : {}),
      },
    });
    if (error) setBusy(null);
  }

  return (
    <div className="flex flex-col gap-2.5">
      <button
        type="button"
        onClick={() => oauth("google")}
        disabled={busy !== null}
        className="flex h-[50px] items-center justify-center gap-2.5 rounded-2xl text-[13px] font-medium text-ink transition-colors hover:bg-ink/5 disabled:opacity-60"
      >
        <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" aria-hidden>
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z" />
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z" />
          <path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84Z" />
          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.3 9.14 5.38 12 5.38Z" />
        </svg>
        Continue with Google
      </button>

      <button
        type="button"
        onClick={() => oauth("apple")}
        disabled={busy !== null}
        className="flex h-[50px] items-center justify-center gap-2.5 rounded-2xl text-[13px] font-medium text-ink transition-colors hover:bg-ink/5 disabled:opacity-60"
      >
        <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
          <path d="M17.05 12.04c-.03-2.83 2.31-4.19 2.42-4.25-1.32-1.93-3.38-2.2-4.11-2.22-1.75-.18-3.41 1.03-4.29 1.03-.88 0-2.25-1.01-3.7-.98-1.9.03-3.66 1.11-4.64 2.81-1.98 3.43-.51 8.5 1.42 11.28.94 1.36 2.06 2.89 3.53 2.83 1.42-.06 1.95-.91 3.66-.91 1.7 0 2.19.91 3.69.88 1.52-.03 2.49-1.39 3.42-2.76 1.08-1.58 1.53-3.11 1.55-3.19-.03-.02-2.98-1.14-3.01-4.53ZM14.26 3.64c.78-.94 1.3-2.26 1.16-3.57-1.12.05-2.47.75-3.27 1.69-.72.83-1.35 2.16-1.18 3.43 1.25.1 2.52-.63 3.29-1.55Z" />
        </svg>
        Continue with Apple
      </button>
    </div>
  );
}
