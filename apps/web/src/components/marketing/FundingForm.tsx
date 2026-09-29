"use client";

import { useState } from "react";
import Link from "next/link";
import { submitTrainingLead } from "@/app/(marketing)/training/actions";
import { SCHEMES, AGE_BANDS, YES_NO_UNSURE, type SchemeId } from "@/lib/training";
import { cn } from "@/lib/cn";

/**
 * The six-question funding matcher on /training (docs/copy/training.md §3).
 *
 * Every field exists to decide a scheme — nothing is collected for its own sake, and
 * the consent line says exactly where the answers go. On success the visitor gets the
 * match rendered in place; we never make them wait for an email to learn the answer.
 *
 * Blue is money-only (CLAUDE.md #2), so the submit button is onyx, not blue.
 */

const field =
  "h-11 w-full rounded-xl border border-line bg-paper px-3.5 text-[14px] text-ink outline-none transition-shadow placeholder:text-faint focus:ring-2 focus:ring-ink/15";
const label = "block text-[13px] font-medium text-ink";

export default function FundingForm({ refCode }: { refCode?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    likely: SchemeId[];
    possible: SchemeId[];
    headline: string;
  } | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const fd = new FormData(e.currentTarget);
    const res = await submitTrainingLead({
      name: String(fd.get("name") ?? ""),
      email: String(fd.get("email") ?? ""),
      postcode: String(fd.get("postcode") ?? ""),
      ageBand: String(fd.get("ageBand") ?? ""),
      lowIncome: String(fd.get("lowIncome") ?? ""),
      hasL3: String(fd.get("hasL3") ?? ""),
      ref: refCode,
    });
    setBusy(false);
    if (!res.ok) setError(res.error);
    else
      setResult({
        likely: res.likely as SchemeId[],
        possible: res.possible as SchemeId[],
        headline: res.headline,
      });
  }

  if (result) {
    return (
      <div className="mx-auto w-full max-w-[560px]">
        <p className="text-[20px] font-semibold tracking-[-0.01em] text-ink">{result.headline}</p>
        <p className="mt-2 text-[14px] leading-relaxed text-muted">
          A provider who runs the route will be in touch. Nothing here is a guarantee — the provider
          confirms eligibility when you enrol.
        </p>

        {result.likely.length > 0 ? (
          <SchemeList title="You look eligible for" ids={result.likely} strong />
        ) : null}
        {result.possible.length > 0 ? (
          <SchemeList title="Worth checking" ids={result.possible} />
        ) : null}

        <Link
          href="/training/funding"
          className="mt-7 inline-block text-[14px] font-medium text-ink underline decoration-line underline-offset-4 hover:decoration-ink"
        >
          Read the full rules for every route
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto w-full max-w-[560px]">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className={label} htmlFor="tl-name">Your name</label>
          <input id="tl-name" name="name" required autoComplete="name" className={cn(field, "mt-1.5")} />
        </div>
        <div className="sm:col-span-2">
          <label className={label} htmlFor="tl-email">Email</label>
          <input id="tl-email" name="email" type="email" required autoComplete="email" className={cn(field, "mt-1.5")} />
        </div>
        <div>
          <label className={label} htmlFor="tl-postcode">Postcode</label>
          <input id="tl-postcode" name="postcode" required autoComplete="postal-code" className={cn(field, "mt-1.5")} />
          <p className="mt-1.5 text-[12px] text-faint">Decides which funding runs in your area.</p>
        </div>
        <div>
          <label className={label} htmlFor="tl-age">Your age</label>
          <select id="tl-age" name="ageBand" required defaultValue="" className={cn(field, "mt-1.5")}>
            <option value="" disabled>Choose…</option>
            {AGE_BANDS.map((a) => (
              <option key={a.value} value={a.value}>{a.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={label} htmlFor="tl-income">Earning under £25,750?</label>
          <select id="tl-income" name="lowIncome" required defaultValue="" className={cn(field, "mt-1.5")}>
            <option value="" disabled>Choose…</option>
            {YES_NO_UNSURE.map((o) => (
              <option key={o.value} value={o.value}>{o.value === "unsure" ? "Prefer not to say" : o.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={label} htmlFor="tl-l3">Already hold a Level 3?</label>
          <select id="tl-l3" name="hasL3" required defaultValue="" className={cn(field, "mt-1.5")}>
            <option value="" disabled>Choose…</option>
            {YES_NO_UNSURE.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
      </div>

      <p className="mt-5 text-[12.5px] leading-relaxed text-muted">
        We share your answers with one training provider so they can contact you about a course.
        Nothing else, and we never sell your details. See our{" "}
        <Link href="/privacy" className="font-medium text-ink underline decoration-line underline-offset-2">
          privacy policy
        </Link>
        .
      </p>

      {error ? (
        <p role="alert" className="mt-3 text-[13px] font-medium text-red-600">{error}</p>
      ) : null}

      <button
        type="submit"
        disabled={busy}
        className="mt-4 h-11 w-full rounded-xl bg-ink px-5 text-[15px] font-semibold text-paper transition-opacity hover:opacity-90 disabled:opacity-60"
      >
        {busy ? "Checking…" : "Find my funded route"}
      </button>
    </form>
  );
}

function SchemeList({ title, ids, strong }: { title: string; ids: SchemeId[]; strong?: boolean }) {
  return (
    <div className="mt-6">
      <p className="text-[12px] font-semibold uppercase tracking-wide text-faint">{title}</p>
      <ul className="mt-2.5 space-y-2.5">
        {ids.map((id) => {
          const s = SCHEMES[id];
          return (
            <li key={id} className="rounded-xl border border-line bg-paper p-4">
              <p className={cn("text-[14px] text-ink", strong ? "font-semibold" : "font-medium")}>
                {s.name}
                {!s.isGrant ? (
                  <span className="ml-2 rounded-md bg-canvas px-1.5 py-0.5 text-[11px] font-medium text-faint">
                    loan, not a grant
                  </span>
                ) : null}
              </p>
              <p className="mt-1 text-[13px] leading-relaxed text-muted">{s.pays}</p>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-faint">{s.caveat}</p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
