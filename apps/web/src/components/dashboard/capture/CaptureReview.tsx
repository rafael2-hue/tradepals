"use client";

import { useId, useMemo, useState } from "react";
import { Check, CheckCircle, Circle, Plus, Trash2, Warning } from "@/lib/icons";
import Button from "../Button";
import AmountInput from "../AmountInput";
import {
  CIRCUIT_COLUMNS,
  FORM_CHOICES,
  choiceHas,
  type FormChoice,
  OBSERVATION_CODES,
  OBSERVATION_CODE_META,
  type CertCircuitInput,
  type CertEditFields,
  type CertObservationInput,
} from "@/lib/certificates-types";
import {
  CAPTURE_SECTIONS,
  REVIEW_CIRCUIT_COLUMNS,
  cellKey,
  countFilled,
  fieldKey,
  sectionOfField,
  type CaptureFieldDef,
  type CaptureSectionId,
} from "@/lib/capture";

/**
 * Capture's review — the clean preview the electrician checks, one section at a time.
 *
 * Every value is shown as it will land on the certificate and is editable in place
 * (click it, type, done). Values the AI flagged carry an amber outline and the
 * reason, with a one-tap "It's right". "Looks right" signs a section off and folds
 * it to a one-line summary; the Complete button (in the page header) only unlocks
 * once all four are signed off. Flat on the canvas (CLAUDE.md #17): headings +
 * spacing, no inner cards; borderless table (#7).
 */

export type ReviewHandlers = {
  onField: <K extends keyof CertEditFields>(key: K, value: CertEditFields[K]) => void;
  onCell: (row: number, column: keyof CertCircuitInput, value: CertCircuitInput[keyof CertCircuitInput]) => void;
  onAddCircuit: () => void;
  onRemoveCircuit: (row: number) => void;
  onObservation: (i: number, patch: Partial<CertObservationInput>) => void;
  onAddObservation: () => void;
  onRemoveObservation: (i: number) => void;
  onResolve: (key: string) => void;
  onCheck: (id: CaptureSectionId, value: boolean) => void;
};

export const QUIET =
  "w-full rounded-md border px-2.5 text-[13px] font-medium text-ink outline-none transition-colors placeholder:font-normal placeholder:text-faint focus:border-ink/40 focus:bg-paper";
export const CALM = "border-transparent bg-canvas hover:border-line";
export const FLAGGED = "border-amber-500/70 bg-canvas";
const LABEL = "text-[12px] text-faint";

/** Which section each open flag belongs to. */
function flagsBySection(flags: Record<string, string>): Record<CaptureSectionId, number> {
  const out: Record<CaptureSectionId, number> = { installation: 0, supply: 0, circuits: 0, observations: 0 };
  for (const key of Object.keys(flags)) {
    if (key.startsWith("c:")) out.circuits++;
    else out[sectionOfField(key.slice(2) as keyof CertEditFields)]++;
  }
  return out;
}

export default function CaptureReview({
  fields,
  flags,
  checked,
  photoCount,
  ...h
}: ReviewHandlers & {
  fields: CertEditFields;
  flags: Record<string, string>;
  checked: CaptureSectionId[];
  photoCount: number;
}) {
  const filled = useMemo(() => countFilled(fields), [fields]);
  const perSection = useMemo(() => flagsBySection(flags), [flags]);
  const open = Object.keys(flags).length;

  function jump(id: CaptureSectionId) {
    document.getElementById(`capture-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const summaries: Record<CaptureSectionId, string> = {
    installation: [fields.client_name, fields.installation_address].filter(Boolean).join(" · ") || "Checked",
    supply: [fields.earthing_type, fields.external_loop_impedance && `Ze ${fields.external_loop_impedance} Ω`, fields.prospective_fault_current && `Ipf ${fields.prospective_fault_current} kA`]
      .filter(Boolean)
      .join(" · ") || "Checked",
    circuits: `${fields.circuits.length} circuit${fields.circuits.length === 1 ? "" : "s"} checked`,
    observations:
      fields.observations.length === 0
        ? "No observations"
        : `${fields.observations.length} observation${fields.observations.length === 1 ? "" : "s"}${
            fields.overall_condition ? ` · ${fields.overall_condition === "satisfactory" ? "Satisfactory" : "Unsatisfactory"}` : ""
          }`,
  };

  return (
    <div className="min-w-0 space-y-9">
      {/* Where you are: what was read, what's left, one tap to each section. */}
      <div>
        <p className="text-[13px] text-muted">
          <span className="font-medium text-ink">
            {filled} {filled === 1 ? "box" : "boxes"} filled
          </span>{" "}
          from {photoCount} photo{photoCount === 1 ? "" : "s"}
          {open > 0 ? (
            <>
              {" · "}
              <span className="font-medium text-amber-600">{open} to check</span>
            </>
          ) : null}
          . Edit any value in place.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {CAPTURE_SECTIONS.map((s) => {
            const done = checked.includes(s.id);
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => jump(s.id)}
                className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[12px] font-medium text-muted transition-colors hover:bg-ink/5 hover:text-ink"
              >
                {done ? (
                  <CheckCircle className="h-3.5 w-3.5 text-green-600" weight="fill" />
                ) : (
                  <Circle className="h-3.5 w-3.5 text-faint" />
                )}
                {s.title}
                {!done && perSection[s.id] > 0 ? <span className="text-amber-600">{perSection[s.id]}</span> : null}
              </button>
            );
          })}
        </div>
      </div>

      {CAPTURE_SECTIONS.map((s) => (
        <ReviewSection
          key={s.id}
          id={s.id}
          title={s.title}
          hint={s.hint}
          summary={summaries[s.id]}
          checked={checked.includes(s.id)}
          openFlags={perSection[s.id]}
          onCheck={(v) => h.onCheck(s.id, v)}
        >
          {s.id === "circuits" ? (
            <CircuitsTable circuits={fields.circuits} flags={flags} {...h} />
          ) : (
            <div className="space-y-6">
              <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                {s.fields.map((fd) => (
                  <ReviewField
                    key={fd.key}
                    def={fd}
                    value={fields[fd.key] as string}
                    flag={flags[fieldKey(fd.key)]}
                    onChange={(v) => h.onField(fd.key, v as CertEditFields[typeof fd.key])}
                    onResolve={() => h.onResolve(fieldKey(fd.key))}
                  />
                ))}
              </div>
              {s.id === "observations" ? <Observations items={fields.observations} {...h} /> : null}
            </div>
          )}
        </ReviewSection>
      ))}
    </div>
  );
}

function ReviewSection({
  id,
  title,
  hint,
  summary,
  checked,
  openFlags,
  onCheck,
  children,
}: {
  id: CaptureSectionId;
  title: string;
  hint: string;
  summary: string;
  checked: boolean;
  openFlags: number;
  onCheck: (value: boolean) => void;
  children: React.ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  const show = !checked || expanded;
  return (
    <section id={`capture-${id}`} className="scroll-mt-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 text-[13px] font-semibold text-ink">
            {checked ? (
              <CheckCircle className="h-4 w-4 shrink-0 text-green-600" weight="fill" />
            ) : (
              <Circle className="h-4 w-4 shrink-0 text-faint" />
            )}
            {title}
          </h3>
          <p className="mt-0.5 pl-6 text-[12px] text-faint">{checked ? summary : hint}</p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {!checked && openFlags > 0 ? (
            <span className="text-[12px] font-medium text-amber-600">{openFlags} to check</span>
          ) : null}
          {checked ? (
            <>
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                className="text-[12px] font-medium text-muted transition-colors hover:text-ink"
              >
                {expanded ? "Hide" : "Show"}
              </button>
              <Button onClick={() => onCheck(false)}>Undo</Button>
            </>
          ) : (
            <Button onClick={() => onCheck(true)}>
              <Check className="h-3.5 w-3.5" /> Looks right
            </Button>
          )}
        </div>
      </div>
      {show ? <div className="mt-4 sm:pl-6">{children}</div> : null}
    </section>
  );
}

export function FlagNote({ reason, onResolve }: { reason: string; onResolve: () => void }) {
  return (
    <p className="flex items-start gap-2 text-[11.5px] leading-snug text-amber-600">
      <Warning className="mt-[1px] h-3 w-3 shrink-0" />
      <span className="min-w-0">
        {reason}{" "}
        <button
          type="button"
          onClick={onResolve}
          className="ml-1 whitespace-nowrap font-medium text-muted underline decoration-line underline-offset-2 transition-colors hover:text-ink"
        >
          It&apos;s right
        </button>
      </span>
    </p>
  );
}

export function ReviewField({
  def,
  value,
  flag,
  onChange,
  onResolve,
}: {
  def: CaptureFieldDef;
  value: string;
  flag: string | undefined;
  onChange: (v: string) => void;
  onResolve: () => void;
}) {
  const id = useId();
  const cls = `${QUIET} h-9 ${flag ? FLAGGED : CALM}`;
  const choice = def.type === "choice" ? FORM_CHOICES[def.key] : undefined;
  return (
    <div className={`flex flex-col gap-1 ${def.full ? "sm:col-span-2" : ""}`}>
      <label htmlFor={id} className={LABEL}>
        {def.label}
      </label>
      {choice ? (
        <ChoiceField id={id} choice={choice} value={value} flagged={Boolean(flag)} onChange={onChange} />
      ) : (
        <input
          id={id}
          type={def.type === "date" ? "date" : "text"}
          className={cls}
          value={value}
          placeholder="Not in the photos"
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      {flag ? <FlagNote reason={flag} onResolve={onResolve} /> : null}
    </div>
  );
}

/**
 * A box the form answers by ticking: yes / no, one of, or several of. Tap to choose,
 * tap the chosen one again to clear it. A value the AI read that isn't one of the
 * options (say "TN-C-S (PME)") still shows, as its own chosen button.
 */
export function ChoiceField({
  id,
  choice,
  value,
  flagged,
  onChange,
}: {
  id?: string;
  choice: FormChoice;
  value: string;
  flagged?: boolean;
  onChange: (v: string) => void;
}) {
  const known = choice.options.some((o) => choiceHas(value, o.value));
  const extra = value && !known && !choice.multi ? [{ value, label: value }] : [];
  const options = [...choice.options, ...extra];
  function pick(v: string) {
    if (choice.multi) {
      const set = new Set(value.split(",").map((x) => x.trim().toLowerCase()).filter(Boolean));
      if (set.has(v)) set.delete(v);
      else set.add(v);
      onChange(choice.options.filter((o) => set.has(o.value)).map((o) => o.value).join(","));
    } else {
      onChange(choiceHas(value, v) ? "" : v);
    }
  }
  return (
    <div id={id} role="group" className={`flex flex-wrap gap-1.5 rounded-md ${flagged ? "outline outline-1 outline-amber-500/70 outline-offset-2" : ""}`}>
      {options.map((o) => {
        const on = choiceHas(value, o.value) || (extra.length > 0 && o.value === value);
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => pick(o.value)}
            className={`h-9 rounded-md border px-3 text-[13px] font-medium transition-colors ${
              on ? "border-ink bg-ink text-paper" : "border-line bg-paper text-ink hover:bg-canvas"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/* ── Board and circuits ────────────────────────────────────────────────────── */

function CircuitsTable({
  circuits,
  flags,
  onCell,
  onAddCircuit,
  onRemoveCircuit,
  onResolve,
}: {
  circuits: CertCircuitInput[];
  flags: Record<string, string>;
} & Pick<ReviewHandlers, "onCell" | "onAddCircuit" | "onRemoveCircuit" | "onResolve">) {
  const [all, setAll] = useState(false);
  const cols = all
    ? CIRCUIT_COLUMNS
    : REVIEW_CIRCUIT_COLUMNS.map((rc) => ({ ...CIRCUIT_COLUMNS.find((c) => c.key === rc.key)!, label: rc.label, w: rc.w }));
  const cellFlags = Object.entries(flags)
    .filter(([k]) => k.startsWith("c:"))
    .map(([k, reason]) => {
      const [, row, column] = k.split(":");
      return { key: k, row: Number(row), column: column as keyof CertCircuitInput, reason };
    })
    .sort((a, b) => a.row - b.row);
  const lookedUp = circuits.some((c) => c.maxZsPermitted != null);

  return (
    <div className="space-y-3">
      {circuits.length === 0 ? (
        <p className="text-[13px] text-faint">
          No circuits were read. Add them below, or go back and add a clearer photo of the board.
        </p>
      ) : (
        <div className="overflow-x-auto pb-1">
          <table className="w-max border-separate border-spacing-0">
            <thead>
              <tr>
                {cols.map((col) => (
                  <th key={col.key} className="whitespace-nowrap px-1 pb-2 text-left text-[11px] font-medium text-faint">
                    {col.label}
                  </th>
                ))}
                <th className="px-1 pb-2" />
              </tr>
            </thead>
            <tbody>
              {circuits.map((c, i) => (
                <tr key={i}>
                  {cols.map((col) => {
                    const flag = flags[cellKey(i, col.key)];
                    const cellCls = `${col.w} h-8 rounded-md border px-2 text-[12px] font-medium text-ink outline-none focus:border-ink/40 focus:bg-paper ${
                      flag ? FLAGGED : CALM
                    }`;
                    return (
                      <td key={col.key} className="px-0.5 py-0.5 align-middle" title={flag}>
                        {col.kind === "bool" ? (
                          <div className={`flex ${col.w} items-center justify-center`}>
                            <input
                              type="checkbox"
                              checked={Boolean(c[col.key])}
                              onChange={(e) => onCell(i, col.key, e.target.checked)}
                              className="h-4 w-4 accent-ink"
                              aria-label={`${col.label}, circuit ${c.circuitNumber ?? i + 1}`}
                            />
                          </div>
                        ) : col.kind === "num" ? (
                          <AmountInput
                            className={cellCls}
                            keepEmpty
                            value={c[col.key] == null ? undefined : Number(c[col.key])}
                            onChange={(n) => onCell(i, col.key, Number.isNaN(n) ? undefined : n)}
                            aria-label={`${col.label}, circuit ${c.circuitNumber ?? i + 1}`}
                          />
                        ) : (
                          <input
                            className={cellCls}
                            value={(c[col.key] as string) ?? ""}
                            onChange={(e) => onCell(i, col.key, e.target.value)}
                            aria-label={`${col.label}, circuit ${c.circuitNumber ?? i + 1}`}
                          />
                        )}
                      </td>
                    );
                  })}
                  <td className="px-1">
                    <button
                      type="button"
                      onClick={() => onRemoveCircuit(i)}
                      className="rounded-full p-1.5 text-faint transition-colors hover:bg-ink/5 hover:text-red-600 active:bg-ink/10"
                      aria-label={`Remove circuit ${c.circuitNumber ?? i + 1}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* The flagged cells, spelled out — so checking them is a list, not a hunt. */}
      {cellFlags.length > 0 ? (
        <ul className="space-y-1.5">
          {cellFlags.map((f) => {
            const col =
              REVIEW_CIRCUIT_COLUMNS.find((c) => c.key === f.column) ?? CIRCUIT_COLUMNS.find((c) => c.key === f.column);
            const no = circuits[f.row]?.circuitNumber ?? f.row + 1;
            return (
              <li key={f.key}>
                <FlagNote reason={`Circuit ${no}, ${col?.label ?? f.column}: ${f.reason}`} onResolve={() => onResolve(f.key)} />
              </li>
            );
          })}
        </ul>
      ) : null}

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <button
          type="button"
          onClick={onAddCircuit}
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted transition-colors hover:text-ink"
        >
          <Plus className="h-3.5 w-3.5" /> Add circuit
        </button>
        <button
          type="button"
          onClick={() => setAll((v) => !v)}
          className="text-[13px] font-medium text-muted transition-colors hover:text-ink"
        >
          {all ? "Key columns only" : `All ${CIRCUIT_COLUMNS.length} columns`}
        </button>
        {lookedUp ? (
          <span className="text-[12px] text-faint">Max Zs is looked up from BS 7671 for each device. Check it against yours.</span>
        ) : null}
      </div>
    </div>
  );
}

/* ── Observations ──────────────────────────────────────────────────────────── */

export function Observations({
  items,
  onObservation,
  onAddObservation,
  onRemoveObservation,
}: { items: CertObservationInput[] } & Pick<ReviewHandlers, "onObservation" | "onAddObservation" | "onRemoveObservation">) {
  return (
    <div className="space-y-3">
      <p className={LABEL}>Observations</p>
      {items.length === 0 ? <p className="text-[13px] text-faint">None found.</p> : null}
      <ul className="space-y-4">
        {items.map((o, i) => (
          <li key={i} className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <div role="group" aria-label="Code" className="flex gap-1">
                {OBSERVATION_CODES.map((c) => {
                  const on = o.code === c;
                  return (
                    <button
                      key={c}
                      type="button"
                      aria-pressed={on}
                      title={OBSERVATION_CODE_META[c].meaning}
                      // Choosing a code, even the same one, confirms it: it's no longer the AI's suggestion.
                      onClick={() => onObservation(i, { code: on && !o.suggested ? "" : c, suggested: false })}
                      className={`h-9 w-11 rounded-md border text-[12.5px] font-semibold transition-colors ${
                        on
                          ? o.suggested
                            ? "border-amber-500 bg-amber-50 text-amber-800"
                            : "border-ink bg-ink text-paper"
                          : "border-line bg-paper text-muted hover:text-ink"
                      }`}
                    >
                      {c}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                aria-pressed={Boolean(o.rectified)}
                onClick={() => onObservation(i, { rectified: !o.rectified })}
                className={`h-9 rounded-md border px-3 text-[12.5px] font-medium transition-colors ${
                  o.rectified ? "border-green-600 bg-green-50 text-green-700" : "border-line bg-paper text-muted hover:text-ink"
                }`}
              >
                {o.rectified ? "Fixed on site ✓" : "Fixed on site"}
              </button>
              <button
                type="button"
                onClick={() => onRemoveObservation(i)}
                className="ml-auto rounded-full p-2 text-faint transition-colors hover:bg-ink/5 hover:text-red-600 active:bg-ink/10"
                aria-label="Remove observation"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            {o.suggested && o.code ? (
              <p className="flex items-center gap-1.5 text-[12px] text-amber-700">
                <Warning className="h-3.5 w-3.5 shrink-0" weight="fill" />
                {o.code} is a suggestion. Tap a code to confirm it.
              </p>
            ) : null}
            <input
              aria-label="Observation"
              className={`${QUIET} ${CALM} h-9`}
              value={o.description}
              placeholder="Observation"
              onChange={(e) => onObservation(i, { description: e.target.value })}
            />
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                aria-label="Location"
                className={`${QUIET} ${CALM} h-9`}
                value={o.location}
                placeholder="Location"
                onChange={(e) => onObservation(i, { location: e.target.value })}
              />
              <input
                aria-label="Recommendation"
                className={`${QUIET} ${CALM} h-9`}
                value={o.recommendation}
                placeholder="Recommendation"
                onChange={(e) => onObservation(i, { recommendation: e.target.value })}
              />
            </div>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={onAddObservation}
        className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted transition-colors hover:text-ink"
      >
        <Plus className="h-3.5 w-3.5" /> Add observation
      </button>
    </div>
  );
}
