"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import AuthShell from "@/components/auth/AuthShell";
import { completeProfile } from "@/app/auth/actions";
import { signOut } from "@/app/dashboard/actions";
import { safeNext } from "@/lib/next-path";

const FIELD =
  "h-[50px] w-full rounded-xl border border-line bg-canvas px-4 text-[15px] text-ink outline-none transition-colors focus:border-ink/40 focus:bg-paper";
const BTN =
  "mt-1 inline-flex h-[50px] w-full items-center justify-center rounded-xl bg-primary text-[15px] font-medium text-white transition-colors hover:bg-primary-hover disabled:opacity-60";

/**
 * Complete-profile step (WEB-32). Reached when a signed-in user has no
 * electricians row yet (rare — most arrive with signup/social metadata).
 */
export default function OnboardingPage() {
  return (
    <Suspense>
      <Onboarding />
    </Suspense>
  );
}

function Onboarding() {
  const router = useRouter();
  // Where they were headed before finishing their details, e.g. the branch a QR opened.
  const next = safeNext(useSearchParams().get("next"));
  const [companyName, setCompanyName] = useState("");
  const [contactName, setContactName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const { error } = await completeProfile(companyName, contactName);
    if (error) {
      setError(error);
      setLoading(false);
      return;
    }
    router.replace(next ?? "/dashboard");
    router.refresh();
  }

  return (
    <AuthShell>
      <div>
        <h1 className="text-[26px] font-semibold tracking-[-0.02em] text-ink">Finish setting up</h1>
        <p className="mt-1.5 text-[14px] text-muted">Tell us your company name to get started.</p>

        <form onSubmit={onSubmit} className="mt-7 flex flex-col gap-3.5">
          <input
            required
            autoComplete="organization"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            placeholder="Company name"
            className={FIELD}
          />
          <input
            autoComplete="name"
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            placeholder="Your name"
            className={FIELD}
          />
          {error ? (
            <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-[13px] text-red-600">{error}</p>
          ) : null}
          <button type="submit" disabled={loading} className={BTN}>
            {loading ? "Saving…" : "Continue"}
          </button>
        </form>

        <form action={signOut} className="mt-5">
          <button type="submit" className="text-[13px] text-faint hover:text-ink">
            Sign out
          </button>
        </form>
      </div>
    </AuthShell>
  );
}
