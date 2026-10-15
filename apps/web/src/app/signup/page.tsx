"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import AuthShell, { AuthLegal } from "@/components/auth/AuthShell";
import PasswordField from "@/components/auth/PasswordField";
import OAuthButtons from "@/components/dashboard/OAuthButtons";
import { signUpCompany, verifyCompanySignup, resendSignupCode } from "@/app/auth/actions";
import { isConsumerEmailDomain, COMPANY_EMAIL_ERROR } from "@/lib/consumer-domains";
import { branchCodeOf, safeNext, withNext } from "@/lib/next-path";

const FIELD =
  "h-[50px] w-full rounded-xl border border-line bg-canvas px-4 text-[15px] text-ink outline-none transition-colors focus:border-ink/40 focus:bg-paper";
const BTN =
  "mt-1 inline-flex h-[50px] w-full items-center justify-center rounded-xl bg-primary text-[15px] font-medium text-white transition-colors hover:bg-primary-hover disabled:opacity-60";

export default function SignupPage() {
  return (
    <AuthShell>
      <Suspense>
        <SignupFlow />
      </Suspense>
    </AuthShell>
  );
}

function SignupFlow() {
  const router = useRouter();
  // Where to land afterwards. From the QR at a wholesaler's counter it's that branch's
  // page, and a personal email (Gmail, Hotmail…) is fine: sole traders use them.
  const next = safeNext(useSearchParams().get("next"));
  const viaBranch = !!branchCodeOf(next);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [companyEmail, setCompanyEmail] = useState("");
  const [companyPhone, setCompanyPhone] = useState("");
  const [password, setPassword] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Step 2 — verification-code entry, shown in the same right panel.
  const [step, setStep] = useState<"form" | "verify">("form");
  const [code, setCode] = useState("");
  const [resent, setResent] = useState(false);

  async function onSignup(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    // Client-side half of the shared denylist (server re-checks authoritatively).
    if (!viaBranch && isConsumerEmailDomain(companyEmail)) {
      setError(COMPANY_EMAIL_ERROR);
      return;
    }

    setLoading(true);
    const { error, needsVerification } = await signUpCompany({
      firstName,
      lastName,
      companyName,
      companyEmail,
      companyPhone,
      password,
      redirectTo: `${window.location.origin}${withNext("/auth/callback", next)}`,
      next,
    });

    if (error) {
      setError(error);
      setLoading(false);
      return;
    }

    if (needsVerification) {
      setStep("verify");
      setLoading(false);
      return;
    }

    // Confirmation disabled — straight on (the dashboard, or the branch they scanned).
    router.replace(next ?? "/dashboard");
    router.refresh();
  }

  async function onVerify(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const { error } = await verifyCompanySignup(companyEmail, code);
    if (error) {
      setError(error);
      setLoading(false);
      return;
    }
    router.replace(next ?? "/dashboard");
    router.refresh();
  }

  async function onResend() {
    setError(null);
    setResent(false);
    const { error } = await resendSignupCode(companyEmail);
    if (error) setError(error);
    else setResent(true);
  }

  if (step === "verify") {
    return (
      <div>
        <h1 className="text-[26px] font-semibold tracking-[-0.02em] text-ink">Check your email</h1>
        <p className="mt-2 text-[14px] text-muted">
          Enter the 6-digit code we sent to{" "}
          <span className="font-medium text-ink">{companyEmail}</span>.
        </p>

        <form onSubmit={onVerify} className="mt-7 flex flex-col gap-3.5">
          <input
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            placeholder="••••••"
            className="h-[56px] w-full rounded-xl border border-line bg-canvas text-center text-[24px] font-medium tracking-[0.5em] text-ink outline-none transition-colors focus:border-ink/40 focus:bg-paper"
          />

          {error ? (
            <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-[13px] text-red-600">{error}</p>
          ) : null}

          <button type="submit" disabled={loading || code.length < 6} className={BTN}>
            {loading ? "Verifying…" : "Verify & continue"}
          </button>
        </form>

        <div className="mt-5 flex items-center justify-between text-[13px]">
          <button
            type="button"
            onClick={() => {
              setStep("form");
              setError(null);
              setCode("");
            }}
            className="text-muted hover:text-ink"
          >
            Back
          </button>
          <button type="button" onClick={onResend} className="font-medium text-ink hover:underline">
            {resent ? "Code resent" : "Resend code"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-[26px] font-semibold tracking-[-0.02em] text-ink">
        {viaBranch ? "Create your account" : "Create your company account"}
      </h1>
      <p className="mt-1.5 text-[14px] text-muted">
        {viaBranch ? "Free. Then join your branch and order parts ahead." : "Run your trade business from the desktop."}
      </p>

      <div className="mt-7">
        <OAuthButtons next={next} />
      </div>

      <div className="my-5 flex items-center gap-3 text-[12px] text-faint">
        <span className="h-px flex-1 bg-line" />
        or
        <span className="h-px flex-1 bg-line" />
      </div>

      <form onSubmit={onSignup} className="flex flex-col gap-3.5">
        <div className="grid grid-cols-2 gap-3.5">
          <input
            required
            autoComplete="given-name"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            placeholder="First name"
            className={FIELD}
          />
          <input
            required
            autoComplete="family-name"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            placeholder="Last name"
            className={FIELD}
          />
        </div>
        <input
          required
          autoComplete="organization"
          value={companyName}
          onChange={(e) => setCompanyName(e.target.value)}
          placeholder={viaBranch ? "Business name" : "Company name"}
          className={FIELD}
        />
        <input
          type="email"
          required
          autoComplete="email"
          value={companyEmail}
          onChange={(e) => setCompanyEmail(e.target.value)}
          placeholder={viaBranch ? "Email" : "Company email (name@yourcompany.co.uk)"}
          className={FIELD}
        />
        <input
          type="tel"
          autoComplete="tel"
          value={companyPhone}
          onChange={(e) => setCompanyPhone(e.target.value)}
          placeholder={viaBranch ? "Mobile number" : "Company phone"}
          className={FIELD}
        />
        <PasswordField
          required
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password (min 6 characters)"
        />

        {error ? (
          <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-[13px] text-red-600">{error}</p>
        ) : null}

        <button type="submit" disabled={loading} className={BTN}>
          {loading ? "Signing up…" : "Sign up"}
        </button>
      </form>

      <p className="mt-5 text-[13px] text-faint">
        Already have an account?{" "}
        <Link href={withNext("/login", next)} className="font-medium text-ink hover:underline">
          Sign in
        </Link>
      </p>

      <AuthLegal />
    </div>
  );
}
