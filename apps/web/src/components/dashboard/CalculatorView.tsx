"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CALCULATORS,
  calculatorHref,
  type CalcField,
  type CalcOutput,
  type CalcValues,
} from "@/lib/calculators";
import { Check, X } from "@/lib/icons";

/**
 * One calculator's page (founder, 12 Oct 2026): the answer, large, then the inputs —
 * short labels with their units and nothing to read, because the electrician knows the
 * maths. It works out as they type. Green is a pass and red a fail, never blue.
 */

type NumberSpec = Extract<CalcField, { kind: "number" }>;
type ChoiceSpec = Extract<CalcField, { kind: "choice" }>;
type ToggleSpec = Extract<CalcField, { kind: "toggle" }>;

/** Number fields sit in a grid sized to how many there are; the rest go in a row under them. */
const GRID: Record<number, string> = {
  3: "grid-cols-3 sm:grid-cols-4",
  5: "grid-cols-3 sm:grid-cols-5",
};

export default function CalculatorView({ id }: { id: string }) {
  const calc = CALCULATORS.find((c) => c.id === id) ?? CALCULATORS[0];
  const [values, setValues] = useState<CalcValues>(() =>
    Object.fromEntries(calc.fields.map((f) => [f.key, f.default])),
  );
  const set = (key: string, v: CalcValues[string]) => setValues((prev) => ({ ...prev, [key]: v }));

  // Runs of number fields, and runs of the other kinds, in the spec's order.
  const runs: CalcField[][] = [];
  for (const f of calc.fields) {
    const last = runs[runs.length - 1];
    if (last && (last[0].kind === "number") === (f.kind === "number")) last.push(f);
    else runs.push([f]);
  }

  return (
    <div className="max-w-[640px] pb-10 pt-2 sm:pt-4">
      <Answer out={calc.compute(values)} name={calc.name} />
      <div className="mt-9 space-y-6">
        {runs.map((run) =>
          run[0].kind === "number" ? (
            <div key={run[0].key} className={`grid gap-3 ${GRID[run.length] ?? "grid-cols-2 sm:grid-cols-4"}`}>
              {(run as NumberSpec[]).map((f) => (
                <NumberField key={f.key} field={f} onChange={(v) => set(f.key, v)} />
              ))}
            </div>
          ) : (
            <div key={run[0].key} className="flex flex-col items-start gap-3">
              {run.map((f) =>
                f.kind === "choice" ? (
                  <Choice key={f.key} field={f} value={String(values[f.key])} onChange={(v) => set(f.key, v)} />
                ) : (
                  <Toggle key={f.key} field={f as ToggleSpec} on={Boolean(values[f.key])} onChange={(v) => set(f.key, v)} />
                ),
              )}
            </div>
          ),
        )}
      </div>
    </div>
  );
}

function Answer({ out, name }: { out: CalcOutput; name: string }) {
  const blank = out.value === "—";
  return (
    <div aria-live="polite">
      {/* A label that just repeats the page's name is left to the big title on phones. */}
      <p className={`text-[13px] font-medium text-muted ${out.label === name ? "hidden lg:block" : ""}`}>{out.label}</p>
      <p className="mt-1.5 flex items-baseline gap-1.5">
        <span className="text-[40px] font-semibold leading-none tracking-[-0.02em] tabular-nums text-ink">{out.value}</span>
        {out.unit && !blank ? <span className="text-[18px] font-medium text-muted">{out.unit}</span> : null}
      </p>
      {out.check ? (
        <p
          className={`mt-3 flex items-center gap-1.5 text-[14px] font-medium ${
            out.check.ok ? "text-emerald-600" : "text-red-600"
          }`}
        >
          {out.check.ok ? <Check className="h-4 w-4 shrink-0" /> : <X className="h-4 w-4 shrink-0" />}
          {out.check.text}
        </p>
      ) : null}
      {out.also?.length ? (
        <dl className="mt-3 space-y-1">
          {out.also.map((a) => (
            <div key={a.label} className="flex items-baseline gap-2 text-[14px]">
              <dt className="text-muted">{a.label}</dt>
              <dd className="font-medium tabular-nums text-ink">{a.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </div>
  );
}

/** Digits and one decimal point as typed; commas read as AmountInput reads them. */
function toNumber(text: string): number {
  let t = text;
  if (t.includes(",")) {
    const lone = t.indexOf(",") === t.lastIndexOf(",");
    t = lone && !t.includes(".") && /,\d{1,2}$/.test(t) ? t.replace(",", ".") : t.replace(/,/g, "");
  }
  return parseFloat(t) || 0;
}

/** Keeps the typed text (so "0." stays while typing) and hands up the number on every key. */
function NumberField({ field, onChange }: { field: NumberSpec; onChange: (v: number) => void }) {
  const [text, setText] = useState(() => String(field.default));
  return (
    <label className="block min-w-0">
      <span className="block truncate text-[12px] text-faint">{field.label}</span>
      <span className="mt-1 flex h-11 items-center gap-1 rounded-lg border border-line bg-canvas px-3 transition-colors focus-within:border-ink/40 focus-within:bg-paper sm:h-10">
        <input
          inputMode="decimal"
          aria-label={field.unit ? `${field.label} (${field.unit})` : field.label}
          value={text}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => {
            const t = e.target.value.replace(/[^0-9.,]/g, "");
            setText(t);
            onChange(toNumber(t));
          }}
          className="w-full min-w-0 bg-transparent text-[16px] font-medium tabular-nums text-ink outline-none sm:text-[15px]"
        />
        {field.unit ? <span className="shrink-0 text-[13px] text-faint">{field.unit}</span> : null}
      </span>
    </label>
  );
}

/** A segmented choice: no track, the chosen option on the light grey (CLAUDE.md #13). */
function Choice({ field, value, onChange }: { field: ChoiceSpec; value: string; onChange: (v: string) => void }) {
  return (
    <div className="min-w-0">
      {field.label ? <span className="mb-1 block text-[12px] text-faint">{field.label}</span> : null}
      <div
        role="radiogroup"
        aria-label={field.label ?? field.options.map((o) => o.label).join(" or ")}
        className="flex flex-wrap gap-1"
      >
        {field.options.map((o) => {
          const on = value === o.value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(o.value)}
              className={`h-9 min-w-9 rounded-lg px-3 text-[14px] font-medium transition-colors ${
                on ? "bg-ink/5 text-ink" : "text-muted hover:bg-ink/5 hover:text-ink"
              }`}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Toggle({ field, on, onChange }: { field: ToggleSpec; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="flex h-9 items-center gap-2.5 text-[14px] font-medium text-ink"
    >
      <span className={`relative h-[24px] w-[42px] shrink-0 rounded-full transition-colors ${on ? "bg-ink" : "bg-line"}`}>
        <span
          className={`absolute left-0 top-[2px] h-[20px] w-[20px] rounded-full bg-paper shadow-sm transition-transform ${
            on ? "translate-x-[20px]" : "translate-x-[2px]"
          }`}
        />
      </span>
      {field.label}
    </button>
  );
}

/** Links from before each calculator had its own page (/dashboard/tools/calculators#voltage-drop)
 *  land on that calculator. */
export function OldCalculatorLink() {
  const router = useRouter();
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (CALCULATORS.some((c) => c.id === id)) router.replace(calculatorHref(id));
  }, [router]);
  return null;
}
