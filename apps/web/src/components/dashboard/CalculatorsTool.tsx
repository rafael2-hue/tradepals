"use client";

import { useState } from "react";
import { CALCULATORS, type Calculator, type CalcValues, type CalcField } from "@/lib/calculators";
import AmountInput from "./AmountInput";

/**
 * Calculators tool (WEB-310) — on-site BS 7671 maths. Each calculator is a card
 * that computes live from the shared specs in lib/calculators.ts. Neutral/onyx
 * styling; green marks a pass, red a fail (never blue — Design.md).
 */
const INPUT =
  "h-[38px] w-full rounded-lg border border-line bg-canvas px-2.5 text-[13px] text-ink outline-none focus:border-ink/40 focus:bg-paper";

function Field({
  field,
  value,
  onChange,
}: {
  field: CalcField;
  value: number | string;
  onChange: (v: number | string) => void;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[12px] text-faint">
        {field.label}
        {field.kind === "number" && field.unit ? ` (${field.unit})` : ""}
      </span>
      {field.kind === "select" ? (
        <select className={INPUT} value={String(value)} onChange={(e) => onChange(e.target.value)}>
          {field.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ) : (
        <AmountInput
          className={INPUT}
          value={typeof value === "number" ? value : Number(value)}
          decimals={field.decimals ?? 2}
          min={field.min}
          onChange={(nv) => onChange(nv)}
        />
      )}
      {field.kind === "number" && field.hint ? <span className="text-[11px] text-faint/80">{field.hint}</span> : null}
    </label>
  );
}

function CalculatorCard({ calc }: { calc: Calculator }) {
  const [values, setValues] = useState<CalcValues>(() =>
    Object.fromEntries(calc.fields.map((f) => [f.key, f.default])),
  );
  const results = calc.compute(values);

  return (
    <section id={calc.id} className="scroll-mt-24 rounded-[18px] border border-line bg-paper p-5">
      <h2 className="text-[13px] font-semibold text-ink">{calc.name}</h2>
      <p className="mt-1 text-[13px] text-muted">{calc.blurb}</p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {calc.fields.map((f) => (
          <Field
            key={f.key}
            field={f}
            value={values[f.key]}
            onChange={(v) => setValues((prev) => ({ ...prev, [f.key]: v }))}
          />
        ))}
      </div>

      <dl className="mt-4 space-y-2 border-t border-line pt-4">
        {results.map((r, i) => (
          <div key={i} className="flex items-baseline justify-between gap-3">
            <dt className="text-[12px] text-faint">
              {r.label}
              {r.hint ? <span className="ml-1.5 text-faint/70">· {r.hint}</span> : null}
            </dt>
            <dd
              className={`shrink-0 text-[13px] font-medium ${
                r.warn ? "text-red-600" : r.good ? "text-emerald-600" : "text-ink"
              }`}
            >
              {r.value}
            </dd>
          </div>
        ))}
      </dl>

      <p className="mt-3 text-[11px] text-faint">{calc.ref}</p>
    </section>
  );
}

export default function CalculatorsTool() {
  return (
    <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
      {CALCULATORS.map((c) => (
        <CalculatorCard key={c.id} calc={c} />
      ))}
    </div>
  );
}
