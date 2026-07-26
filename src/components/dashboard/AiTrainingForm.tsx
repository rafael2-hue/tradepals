"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Plus, X } from "@/lib/icons";
import {
  SERVICE_CATEGORIES,
  WHOLESALER_PRESETS,
  PRICING_ADJ_MIN,
  PRICING_ADJ_MAX,
  type AiTraining,
} from "@/lib/ai-training-types";
import { saveAiTraining } from "@/app/dashboard/ai-training/actions";
import { HeaderSlot } from "./HeaderSlot";
import { toast } from "@/lib/toast";
import AmountInput from "./AmountInput";

// Header action pill (rule #16 · #13) — "Save changes" lives in the pinned header.
const HBTN_PRIMARY =
  "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full bg-ink px-3 text-[12px] font-medium text-paper hover:bg-ink-700 disabled:opacity-50";

const FIELD =
  "h-[46px] w-full rounded-xl border border-line bg-canvas px-3.5 text-[13px] text-ink outline-none focus:border-brand-400 focus:bg-paper";
const LABEL = "text-[13px] font-medium text-muted";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[18px] border border-line bg-paper p-5 sm:p-6">
      <h2 className="text-[13px] font-semibold text-ink">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Toggle({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onClick}
      className={`relative h-[24px] w-[42px] shrink-0 rounded-full transition-colors ${on ? "bg-brand-500" : "bg-line"}`}
    >
      <span
        className={`absolute top-[2px] h-[20px] w-[20px] rounded-full bg-white transition-transform ${on ? "translate-x-[20px]" : "translate-x-[2px]"}`}
      />
    </button>
  );
}

// WEB-304 — same comma rules as AmountInput, for the string-typed rate fields:
// a lone "," with 1-2 trailing digits is a decimal ("12,50"); else thousands.
function resolveCommas(s: string): string {
  if (!s.includes(",")) return s;
  const lone = s.indexOf(",") === s.lastIndexOf(",");
  if (lone && !s.includes(".") && /,\d{1,2}$/.test(s)) return s.replace(",", ".");
  return s.replace(/,/g, "");
}

const RATE_FIELDS: { k: keyof AiTraining; label: string }[] = [
  { k: "hourly_rate", label: "Hourly rate" },
  { k: "out_of_hours_rate", label: "Out-of-hours rate" },
  { k: "weekend_rate", label: "Weekend rate" },
];

export default function AiTrainingForm({ initial }: { initial: AiTraining }) {
  const router = useRouter();
  const [t, setT] = useState<AiTraining>(initial);
  const [pending, start] = useTransition();
  const [wholesalerInput, setWholesalerInput] = useState("");

  const dirty = useMemo(() => JSON.stringify(t) !== JSON.stringify(initial), [t, initial]);

  function set<K extends keyof AiTraining>(k: K, v: AiTraining[K]) {
    setT((p) => ({ ...p, [k]: v }));
  }

  // WEB-478 — "Preferred wholesalers" is a multi-select persisted comma-joined
  // in the existing `preferred_supplier` TEXT column (mirrors how certifications
  // round-trip a comma list). Presets toggle; any free-text custom rides alongside.
  const wholesalers = useMemo(
    () => t.preferred_supplier.split(",").map((s) => s.trim()).filter(Boolean),
    [t.preferred_supplier],
  );
  function commitWholesalers(list: string[]) {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const raw of list) {
      const v = raw.trim();
      const key = v.toLowerCase();
      if (v && !seen.has(key)) {
        seen.add(key);
        out.push(v);
      }
    }
    set("preferred_supplier", out.join(", "));
  }
  function toggleWholesaler(name: string) {
    const has = wholesalers.some((w) => w.toLowerCase() === name.toLowerCase());
    commitWholesalers(has ? wholesalers.filter((w) => w.toLowerCase() !== name.toLowerCase()) : [...wholesalers, name]);
  }
  function addCustomWholesaler() {
    const v = wholesalerInput.trim();
    if (!v) return;
    commitWholesalers([...wholesalers, v]);
    setWholesalerInput("");
  }
  function toggleService(s: string) {
    setT((p) => ({ ...p, services_offered: { ...p.services_offered, [s]: !p.services_offered[s] } }));
  }
  function setServicePrice(i: number, patch: Partial<AiTraining["services"][number]>) {
    setT((p) => ({ ...p, services: p.services.map((s, x) => (x === i ? { ...s, ...patch } : s)) }));
  }
  function addServicePrice() {
    setT((p) => ({ ...p, services: [...p.services, { name: "", price_low: 0, price_high: 0, duration_hours: 0 }] }));
  }
  function removeServicePrice(i: number) {
    setT((p) => ({ ...p, services: p.services.filter((_, x) => x !== i) }));
  }

  function save() {
    start(async () => {
      const { error } = await saveAiTraining(t);
      if (error) {
        toast.error(error);
        return;
      }
      toast.success("AI training saved");
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <Section title="How you charge">
        <div className="grid gap-4 sm:grid-cols-3">
          {RATE_FIELDS.map((f) => (
            <label key={f.k} className="block">
              <span className={LABEL}>{f.label}</span>
              <div className="relative mt-1.5">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[13px] text-faint">£</span>
                <input
                  inputMode="decimal"
                  value={t[f.k] as string}
                  onChange={(e) => set(f.k, e.target.value.replace(/[^0-9.,]/g, "") as AiTraining[typeof f.k])}
                  onBlur={() => set(f.k, resolveCommas(t[f.k] as string) as AiTraining[typeof f.k])}
                  placeholder="e.g. 65"
                  className={`${FIELD} pl-7`}
                />
              </div>
            </label>
          ))}
        </div>
        <div className="mt-4 flex items-center justify-between gap-3">
          <span className="text-[13px] text-ink">I charge VAT</span>
          <Toggle on={t.vat_registered} onClick={() => set("vat_registered", !t.vat_registered)} />
        </div>
        <label className="mt-4 block sm:max-w-[240px]">
          <span className={LABEL}>Default markup %</span>
          <div className="relative mt-1.5">
            <input
              inputMode="decimal"
              value={t.default_markup}
              onChange={(e) => set("default_markup", e.target.value.replace(/[^0-9.,]/g, ""))}
              onBlur={() => set("default_markup", resolveCommas(t.default_markup))}
              placeholder="e.g. 20"
              className={`${FIELD} pr-8`}
            />
            <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[13px] text-faint">%</span>
          </div>
          <span className="mt-1 block text-[12px] text-faint">
            Your standard markup on materials and parts. Separate from the quote nudge below.
          </span>
        </label>
      </Section>

      <Section title="Tweak the quotes">
        <div className="flex items-center justify-between">
          <span className={LABEL}>Bump quotes up or down</span>
          <span className="text-[13px] font-medium text-ink">
            {t.pricing_adjustment > 0 ? "+" : ""}
            {t.pricing_adjustment}%
          </span>
        </div>
        <input
          type="range"
          min={PRICING_ADJ_MIN}
          max={PRICING_ADJ_MAX}
          step={1}
          value={t.pricing_adjustment}
          onChange={(e) => set("pricing_adjustment", parseInt(e.target.value, 10))}
          className="mt-3 w-full accent-ink"
        />
        <div className="mt-1 flex justify-between text-[12px] text-faint">
          <span>{PRICING_ADJ_MIN}% cheaper</span>
          <span>+{PRICING_ADJ_MAX}% higher</span>
        </div>
        <p className="mt-2 text-[13px] text-faint">
          Quietly nudges every quote up or down. Use it if the AI&apos;s prices feel a bit off for your patch.
        </p>
      </Section>

      <Section title="Services you offer">
        <div className="grid gap-2 sm:grid-cols-2">
          {SERVICE_CATEGORIES.map((s) => {
            const on = !!t.services_offered[s];
            return (
              <button
                key={s}
                type="button"
                onClick={() => toggleService(s)}
                className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-[13px] transition-colors ${
                  on ? "border-brand-500 bg-brand-50 text-brand-700" : "border-line bg-canvas text-ink hover:bg-paper"
                }`}
              >
                {s}
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full ${on ? "bg-brand-500 text-white" : "border border-line"}`}
                >
                  {on ? <Check className="h-3 w-3" /> : null}
                </span>
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Set your prices per service">
        <p className="text-[13px] text-faint">
          Your real prices — the AI uses these ranges + typical durations directly when it quotes.
        </p>
        <div className="mt-3 space-y-2">
          {t.services.map((s, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2">
              <input
                value={s.name}
                onChange={(e) => setServicePrice(i, { name: e.target.value })}
                placeholder="Service (e.g. Consumer unit swap)"
                className="h-[42px] min-w-[180px] flex-1 rounded-lg border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-brand-400 focus:bg-paper"
              />
              <span className="flex items-center gap-1 text-[13px] text-faint">
                £
                <AmountInput
                  value={s.price_low}
                  onChange={(n) => setServicePrice(i, { price_low: n })}
                  placeholder="low"
                  className="h-[42px] w-20 rounded-lg border border-line bg-canvas px-2 text-right text-[13px] text-ink outline-none focus:border-brand-400"
                />
                –£
                <AmountInput
                  value={s.price_high}
                  onChange={(n) => setServicePrice(i, { price_high: n })}
                  placeholder="high"
                  className="h-[42px] w-20 rounded-lg border border-line bg-canvas px-2 text-right text-[13px] text-ink outline-none focus:border-brand-400"
                />
              </span>
              <span className="flex items-center gap-1 text-[13px] text-faint">
                <AmountInput
                  value={s.duration_hours}
                  onChange={(n) => setServicePrice(i, { duration_hours: n })}
                  placeholder="hrs"
                  className="h-[42px] w-16 rounded-lg border border-line bg-canvas px-2 text-right text-[13px] text-ink outline-none focus:border-brand-400"
                />
                h
              </span>
              <button
                type="button"
                onClick={() => removeServicePrice(i)}
                className="rounded-lg p-2 text-faint hover:bg-canvas hover:text-red-600"
                aria-label="Remove service"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={addServicePrice}
          className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-medium text-brand-600 hover:underline"
        >
          <Plus className="h-3.5 w-3.5" /> Add a service price
        </button>
      </Section>

      <Section title="Where you work">
        <label className="block">
          <span className={LABEL}>Service area</span>
          <input
            value={t.service_area}
            onChange={(e) => set("service_area", e.target.value)}
            placeholder="e.g. Manchester + 20 miles"
            className={`${FIELD} mt-1.5`}
          />
        </label>
      </Section>

      <Section title="Certifications & wholesalers">
        <label className="block">
          <span className={LABEL}>Certifications</span>
          <input
            value={t.certifications}
            onChange={(e) => set("certifications", e.target.value)}
            placeholder="NICEIC, Part P, 18th Edition"
            className={`${FIELD} mt-1.5`}
          />
          <span className="mt-1 block text-[12px] text-faint">Separate with commas.</span>
        </label>

        <div className="mt-5">
          <span className={LABEL}>Preferred wholesalers</span>
          <p className="mt-1 text-[12px] text-faint">
            Where you buy your parts. Tap the ones you use — used for parts-ordering.
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {WHOLESALER_PRESETS.map((w) => {
              const on = wholesalers.some((x) => x.toLowerCase() === w.toLowerCase());
              return (
                <button
                  key={w}
                  type="button"
                  onClick={() => toggleWholesaler(w)}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-[13px] transition-colors ${
                    on ? "border-brand-500 bg-brand-50 text-brand-700" : "border-line bg-canvas text-ink hover:bg-paper"
                  }`}
                >
                  {w}
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full ${on ? "bg-brand-500 text-white" : "border border-line"}`}
                  >
                    {on ? <Check className="h-3 w-3" /> : null}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Free-text customs (e.g. a specific local branch) that aren't presets. */}
          {wholesalers.filter((w) => !WHOLESALER_PRESETS.some((p) => p.toLowerCase() === w.toLowerCase())).length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {wholesalers
                .filter((w) => !WHOLESALER_PRESETS.some((p) => p.toLowerCase() === w.toLowerCase()))
                .map((w) => (
                  <span
                    key={w}
                    className="inline-flex items-center gap-1.5 rounded-full border border-brand-500 bg-brand-50 px-3 py-1 text-[13px] text-brand-700"
                  >
                    {w}
                    <button
                      type="button"
                      onClick={() => toggleWholesaler(w)}
                      className="text-brand-700/70 hover:text-brand-700"
                      aria-label={`Remove ${w}`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ))}
            </div>
          )}

          <div className="mt-3 flex items-center gap-2">
            <input
              value={wholesalerInput}
              onChange={(e) => setWholesalerInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addCustomWholesaler();
                }
              }}
              placeholder="Add another wholesaler"
              className="h-[42px] min-w-0 flex-1 rounded-lg border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-brand-400 focus:bg-paper"
            />
            <button
              type="button"
              onClick={addCustomWholesaler}
              disabled={!wholesalerInput.trim()}
              className="inline-flex h-[42px] shrink-0 items-center gap-1.5 rounded-lg border border-line bg-canvas px-3 text-[13px] font-medium text-ink hover:bg-paper disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </div>
        </div>
      </Section>

      <Section title="Pricing rules & instructions">
        <label className="block">
          <span className={LABEL}>Tell the AI how you price — IF/THEN rules, anything it should always do</span>
          <textarea
            value={t.custom_instructions}
            onChange={(e) => set("custom_instructions", e.target.value)}
            rows={5}
            placeholder="e.g. If the job needs scaffolding, add £400. Always allow 2 hours minimum for a call-out."
            className="mt-1.5 w-full rounded-xl border border-line bg-canvas px-3.5 py-3 text-[13px] text-ink outline-none focus:border-brand-400 focus:bg-paper"
          />
        </label>
      </Section>

      {/* WEB-377 — "Save changes" lives in the pinned PageHeader (portaled), not a
          sticky bottom bar; status shows inline below the header. */}
      <HeaderSlot>
        <button onClick={save} disabled={pending || !dirty} title="Save changes" className={HBTN_PRIMARY}>
          {pending ? "Saving…" : "Save changes"}
        </button>
      </HeaderSlot>
    </div>
  );
}
