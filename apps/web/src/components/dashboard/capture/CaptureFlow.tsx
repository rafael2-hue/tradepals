"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Camera, CheckCircle, ArrowLeft, ArrowRight, Loader2, Sparkles, Upload, X } from "@/lib/icons";
import Button, { buttonClass } from "../Button";
import { HeaderSlot } from "../HeaderSlot";
import PreviewOverlay from "../PreviewOverlay";
import CaptureReview from "./CaptureReview";
import CaptureSteps from "./CaptureSteps";
import CaptureDocument from "./CaptureDocument";
import type { Biz } from "@/components/cert-pdf/CertForms";
import { toast } from "@/lib/toast";
import { createClient } from "@/lib/supabase/client";
import { addDocument } from "@/app/dashboard/documents/actions";
import { readCapturePhotos, completeCapture } from "@/app/dashboard/capture/actions";
import { shrinkForUpload, type ShrunkImage } from "@/lib/image-compress";
import { CERT_TYPE_META, type CertCircuitInput, type CertEditFields, type CertObservationInput } from "@/lib/certificates-types";
import {
  CAPTURE_CERT_OPTIONS,
  CAPTURE_MAX_PHOTOS,
  CAPTURE_SECTIONS,
  buildCards,
  cardIdsForSection,
  cardOfFlag,
  cellKey,
  checkKey,
  circuitCardId,
  emptyCertEditFields,
  fieldKey,
  mergeCaptureFields,
  type CaptureCertType,
  type CaptureJobOption,
  type CaptureResult,
  type CaptureSectionId,
} from "@/lib/capture";
import { DEMO_CAPTURE_PHOTOS, demoCaptureResult } from "@/lib/capture-demo";

/**
 * Capture — photos in, a checked certificate out, saved on the job.
 *
 *   1 · Add     pick the job + certificate, add photos (camera on a phone, drag-drop
 *               on a desktop). Photos stay in the browser until Read.
 *   2 · Read    photos are shrunk in the browser (a phone photo alone would blow the
 *               4 MB action cap), then read together in one AI turn.
 *   3 · Review  the clean preview (CaptureReview): every section checked by a person,
 *               AI-flagged values called out. Complete unlocks when all four are done.
 *   4 · Done    the certificate is on the job (in progress — signatures + issue happen
 *               in the certificate editor) and the photos are kept with the job.
 *
 * `mode="demo"` is the public demo (/demo/capture): sample photos, a pre-read result,
 * no AI call and nothing saved — and it says so on screen.
 */

type Photo = { id: string; name: string; url: string; file?: File; sample?: boolean };
type Step = "add" | "reading" | "review" | "saving" | "done";

const FIELD =
  "h-[42px] w-full rounded-lg border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-ink/40 focus:bg-paper";
const LABEL = "text-[12px] text-faint";
const SECTION_TITLE = "text-[13px] font-semibold text-ink";

function todayISO(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function tooBig(e: unknown): boolean {
  const msg = e instanceof Error ? e.message : "";
  return /body exceeded|413|too large|payload/i.test(msg);
}

export default function CaptureFlow({
  mode,
  jobs,
  initialJobId,
  biz = null,
}: {
  mode: "live" | "demo";
  jobs: CaptureJobOption[];
  initialJobId: string | null;
  /** The firm's details for the certificate's title block (the check shows the real form). */
  biz?: Biz;
}) {
  const demo = mode === "demo";
  const [step, setStep] = useState<Step>("add");
  const [jobId, setJobId] = useState<string>(initialJobId ?? "");
  const [certType, setCertType] = useState<CaptureCertType>("eicr");
  const [photos, setPhotos] = useState<Photo[]>(() =>
    demo ? DEMO_CAPTURE_PHOTOS.map((p) => ({ ...p, sample: true })) : [],
  );
  const [fields, setFields] = useState<CertEditFields>(emptyCertEditFields);
  const [flags, setFlags] = useState<Record<string, string>>({});
  // Signed-off cards (lib/capture buildCards ids). The list view's sections map
  // onto the same ids, so both views share one checked state.
  const [checked, setChecked] = useState<string[]>([]);
  const [view, setView] = useState<"certificate" | "steps" | "list">("certificate");
  const [viewing, setViewing] = useState<number | null>(null);
  const [keepPhotos, setKeepPhotos] = useState(true);
  const [dragging, setDragging] = useState(false);
  const [done, setDone] = useState<{ certId: string | null; photosSaved: number } | null>(null);
  const shrunk = useRef<ShrunkImage[]>([]);
  const cameraInput = useRef<HTMLInputElement>(null);
  const libraryInput = useRef<HTMLInputElement>(null);

  const job = jobs.find((j) => j.id === jobId) ?? null;
  const cards = buildCards(fields);
  const allChecked = cards.every((c) => checked.includes(c.id));
  const checkedCount = cards.filter((c) => checked.includes(c.id)).length;
  const checkedSections = CAPTURE_SECTIONS.filter((s) =>
    cardIdsForSection(s.id, fields).every((id) => checked.includes(id)),
  ).map((s) => s.id);
  const certLabel = CERT_TYPE_META[certType].label;

  // Object URLs for chosen photos are released when the page goes away.
  const photosRef = useRef(photos);
  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);
  useEffect(
    () => () => {
      for (const p of photosRef.current) if (p.file) URL.revokeObjectURL(p.url);
    },
    [],
  );

  /* ── 1 · Photos ─────────────────────────────────────────────────────────── */

  function addFiles(list: FileList | File[]) {
    const files = Array.from(list).filter((f) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name));
    if (!files.length) return;
    const room = CAPTURE_MAX_PHOTOS - photos.length;
    if (room <= 0) {
      toast.info(`Up to ${CAPTURE_MAX_PHOTOS} photos at a time.`);
      return;
    }
    if (files.length > room) toast.info(`Up to ${CAPTURE_MAX_PHOTOS} photos at a time. Added the first ${room}.`);
    setPhotos((prev) => [
      ...prev,
      ...files.slice(0, room).map((f) => ({ id: newId(), name: f.name, url: URL.createObjectURL(f), file: f })),
    ]);
  }

  function removePhoto(id: string) {
    setPhotos((prev) => {
      const gone = prev.find((p) => p.id === id);
      if (gone?.file) URL.revokeObjectURL(gone.url);
      return prev.filter((p) => p.id !== id);
    });
  }

  /* ── 2 · Read ───────────────────────────────────────────────────────────── */

  async function read() {
    if (!photos.length || step === "reading") return;
    setStep("reading");
    try {
      let result: CaptureResult;
      if (demo) {
        await new Promise((r) => setTimeout(r, 2200));
        result = demoCaptureResult(todayISO());
      } else {
        const files = photos.map((p) => p.file).filter((f): f is File => Boolean(f));
        try {
          shrunk.current = await shrinkForUpload(files);
        } catch {
          toast.error("One of the photos couldn't be opened here. Take it again, or use a JPEG or PNG.");
          setStep("add");
          return;
        }
        const res = await readCapturePhotos({
          certType,
          images: shrunk.current.map((s) => ({ base64: s.base64, mime: s.mime })),
        });
        if (!res.ok) {
          toast.error(res.error);
          setStep("add");
          return;
        }
        result = res.result;
      }

      // The job fills what photos rarely show (who and where), and today is the
      // inspection date unless the photos say otherwise. All of it stays editable.
      const next = mergeCaptureFields(emptyCertEditFields(), result.fields);
      if (!next.client_name && job?.customer) next.client_name = job.customer;
      if (!next.installation_address && job?.address) next.installation_address = job.address;
      // A date input only takes YYYY-MM-DD; anything else would show as blank.
      if (!/^\d{4}-\d{2}-\d{2}$/.test(next.date_of_inspection)) next.date_of_inspection = todayISO();

      setFields(next);
      setFlags(Object.fromEntries(result.checks.map((c) => [checkKey(c), c.reason])));
      setChecked([]);
      setStep("review");
      if (!result.fields.circuits?.length) {
        toast.info("No circuits came back. Add a clearer photo of the board, or fill them in.");
      }
    } catch (e) {
      toast.error(
        tooBig(e) ? "Those photos were too large to send together. Try fewer photos." : "Couldn't read the photos. Try again.",
      );
      setStep("add");
    }
  }

  /* ── 3 · Review ─────────────────────────────────────────────────────────── */

  function resolve(key: string) {
    setFlags((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  const handlers = {
    onField: <K extends keyof CertEditFields>(key: K, value: CertEditFields[K]) => {
      setFields((p) => ({ ...p, [key]: value }));
      resolve(fieldKey(key));
    },
    onCell: (row: number, column: keyof CertCircuitInput, value: CertCircuitInput[keyof CertCircuitInput]) => {
      setFields((p) => ({ ...p, circuits: p.circuits.map((c, i) => (i === row ? { ...c, [column]: value } : c)) }));
      resolve(cellKey(row, column));
    },
    onAddCircuit: () => {
      setFields((p) => ({
        ...p,
        circuits: [
          ...p.circuits,
          {
            circuitNumber: (p.circuits.at(-1)?.circuitNumber ?? p.circuits.length) + 1,
            circuitDesignation: "",
            typeOfWiring: "",
            referenceMethod: "",
            overcurrentDevice: "",
            conductorSizeLive: "",
            conductorSizeCpc: "",
            ocpdType: "",
            rcdButton: "",
            afddButton: "",
            rcdPresent: false,
            polarity: false,
            observations: "",
          },
        ],
      }));
    },
    onRemoveCircuit: (row: number) => {
      setFields((p) => ({ ...p, circuits: p.circuits.filter((_, i) => i !== row) }));
      // Circuit parts are keyed by row too — drop the removed one, shift the rest up.
      setChecked((prev) =>
        prev.flatMap((id) => {
          if (!id.startsWith("circuit:")) return [id];
          const i = Number(id.slice(8));
          if (i === row) return [];
          return [circuitCardId(i > row ? i - 1 : i)];
        }),
      );
      // Flags are keyed by row index — drop the removed row's and shift the rest up.
      setFlags((prev) => {
        const next: Record<string, string> = {};
        for (const [k, reason] of Object.entries(prev)) {
          if (!k.startsWith("c:")) {
            next[k] = reason;
            continue;
          }
          const [, r, col] = k.split(":");
          const i = Number(r);
          if (i === row) continue;
          next[`c:${i > row ? i - 1 : i}:${col}`] = reason;
        }
        return next;
      });
    },
    onObservation: (i: number, patch: Partial<CertObservationInput>) =>
      setFields((p) => ({ ...p, observations: p.observations.map((o, x) => (x === i ? { ...o, ...patch } : o)) })),
    onAddObservation: () => {
      setFields((p) => ({
        ...p,
        observations: [...p.observations, { code: "", description: "", location: "", recommendation: "" }],
      }));
      setChecked((c) => c.filter((id) => id !== "observations"));
    },
    onRemoveObservation: (i: number) => setFields((p) => ({ ...p, observations: p.observations.filter((_, x) => x !== i) })),
    onResolve: resolve,
    // List view: a whole section at once.
    onCheck: (id: CaptureSectionId, value: boolean) => setCards(cardIdsForSection(id, fields), value),
  };

  /** Sign cards off (or undo). Signing a card off confirms the flagged values on it. */
  function setCards(ids: string[], value: boolean) {
    setChecked((c) => (value ? [...c.filter((x) => !ids.includes(x)), ...ids] : c.filter((x) => !ids.includes(x))));
    if (value) setFlags((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => !ids.includes(cardOfFlag(k)))));
  }

  /* ── 4 · Complete ───────────────────────────────────────────────────────── */

  async function complete() {
    if (!allChecked || step === "saving") return;
    if (demo) {
      setDone({ certId: null, photosSaved: 0 });
      setStep("done");
      return;
    }
    setStep("saving");
    try {
      const res = await completeCapture({ certType, jobId: jobId || null, fields });
      if (!res.ok) {
        toast.error(res.error);
        setStep("review");
        return;
      }
      let saved = 0;
      if (keepPhotos && res.photoFolder && shrunk.current.length) {
        const supabase = createClient();
        const stamp = todayISO();
        for (const [i, img] of shrunk.current.entries()) {
          const path = `${res.photoFolder}/${Date.now()}-capture-${i + 1}.jpg`;
          const { error } = await supabase.storage
            .from("documents")
            .upload(path, img.blob, { upsert: false, contentType: "image/jpeg" });
          if (error) continue;
          const doc = await addDocument({
            name: `Capture ${stamp} photo ${i + 1}.jpg`,
            path,
            size: img.blob.size,
            mime: "image/jpeg",
            jobId: jobId || null,
            kind: "image",
          });
          if (!doc.error) saved++;
        }
        if (saved < shrunk.current.length) toast.info("Some photos couldn't be kept with the job. The certificate is saved.");
      }
      if (res.warning) toast.info(res.warning);
      else toast.success(job ? `${certLabel} saved to the job.` : `${certLabel} saved.`);
      setDone({ certId: res.certId, photosSaved: saved });
      setStep("done");
    } catch {
      toast.error("Couldn't save. Your checked capture is still here. Try again.");
      setStep("review");
    }
  }

  function backToPhotos() {
    setStep("add");
    setFlags({});
    setChecked([]);
  }

  function newCapture() {
    if (!demo) {
      for (const p of photos) if (p.file) URL.revokeObjectURL(p.url);
      setPhotos([]);
    }
    shrunk.current = [];
    setFields(emptyCertEditFields());
    setFlags({});
    setChecked([]);
    setDone(null);
    setStep("add");
  }

  /* ── Render ─────────────────────────────────────────────────────────────── */

  const reading = step === "reading";
  const saving = step === "saving";

  return (
    <>
      <HeaderSlot>
        {step === "add" || reading ? (
          <Button variant="primary" onClick={read} disabled={!photos.length || reading}>
            {reading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            {reading ? "Reading…" : photos.length ? `Read ${photos.length} photo${photos.length === 1 ? "" : "s"}` : "Read photos"}
          </Button>
        ) : step === "review" || saving ? (
          <>
            <span className="hidden text-[12px] font-medium tabular-nums text-muted sm:inline">
              {checkedCount} of {cards.length} checked
            </span>
            <Button onClick={backToPhotos} disabled={saving}>
              <ArrowLeft className="h-3.5 w-3.5" /> Photos
            </Button>
            <Button
              variant="primary"
              onClick={complete}
              disabled={!allChecked || saving}
              title={allChecked ? undefined : "Check every part first"}
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle className="h-3.5 w-3.5" />}
              {job ? "Complete & save to job" : "Complete & save"}
            </Button>
          </>
        ) : (
          <Button onClick={newCapture}>New capture</Button>
        )}
      </HeaderSlot>

      {demo ? (
        <p data-demo-note className="mb-6 max-w-3xl text-[12px] leading-relaxed text-faint">
          <span className="mr-1.5 rounded-md border border-line px-1.5 py-0.5 font-medium text-muted">Demo</span>
          Sample photos of one flat&apos;s board and a pre-read result, so you can try the whole flow. Nothing is sent
          or saved. In your account, Capture reads your own photos.
        </p>
      ) : null}

      {step === "add" || reading ? (
        <div className="space-y-8 pb-10">
          <section>
            {/* No jobs to pick (Certify has no Jobs, or none yet): just the certificate. */}
            <h3 className={SECTION_TITLE}>{jobs.length > 0 ? "Job and certificate" : "Certificate"}</h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:max-w-3xl">
              {jobs.length > 0 ? (
                <label className="flex flex-col gap-1.5">
                  <span className={LABEL}>Job</span>
                  <select className={FIELD} value={jobId} onChange={(e) => setJobId(e.target.value)} disabled={reading}>
                    <option value="">No job. Save the certificate on its own</option>
                    {jobs.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.label}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              <label className="flex flex-col gap-1.5">
                <span className={LABEL}>{jobs.length > 0 ? "Certificate" : "Type"}</span>
                <select
                  className={FIELD}
                  value={certType}
                  onChange={(e) => setCertType(e.target.value as CaptureCertType)}
                  disabled={reading}
                >
                  {CAPTURE_CERT_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}: {o.full}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </section>

          <section
            onDragOver={(e) => {
              if (demo || reading) return;
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              if (demo || reading) return;
              e.preventDefault();
              setDragging(false);
              addFiles(e.dataTransfer.files);
            }}
          >
            <h3 className={SECTION_TITLE}>Photos</h3>
            <p className="mt-0.5 text-[12px] text-faint">
              The board with the cover off, the circuit chart, your notes or test sheet. Up to {CAPTURE_MAX_PHOTOS}, read
              together.
            </p>

            {reading ? (
              <p className="mt-3 flex items-center gap-2 text-[13px] font-medium text-ink">
                <Loader2 className="h-4 w-4 animate-spin" />
                Reading {photos.length} photo{photos.length === 1 ? "" : "s"}. This usually takes 10 to 30 seconds.
              </p>
            ) : null}

            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {photos.map((p, i) => (
                <figure key={p.id} className="group relative">
                  <button
                    type="button"
                    onClick={() => setViewing(i)}
                    className={`block aspect-[4/3] w-full overflow-hidden rounded-lg border border-line bg-canvas ${
                      reading ? "animate-pulse" : ""
                    }`}
                    aria-label={`View photo ${i + 1}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- local object URLs + static samples */}
                    <img src={p.url} alt={p.name} className="h-full w-full object-cover" />
                  </button>
                  <figcaption className="mt-1.5 truncate text-[12px] text-muted">
                    {i + 1}. {p.sample ? p.name : "Photo"}
                  </figcaption>
                  {!p.sample && !reading ? (
                    <button
                      type="button"
                      onClick={() => removePhoto(p.id)}
                      className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-md bg-paper text-muted shadow-button transition-colors hover:text-red-600"
                      aria-label={`Remove photo ${i + 1}`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </figure>
              ))}

              {!reading && photos.length < CAPTURE_MAX_PHOTOS ? (
                <div
                  className={`flex aspect-[4/3] flex-col items-center justify-center gap-2 rounded-lg border border-dashed p-3 text-center transition-colors ${
                    dragging ? "border-ink/40 bg-canvas" : "border-line"
                  } ${photos.length === 0 ? "col-span-2" : ""}`}
                >
                  {demo ? (
                    <>
                      <p className="text-[12px] text-muted">Reading your own photos needs an account.</p>
                      <a href="/signup" target="_top" className={buttonClass("primary")}>
                        Get started
                      </a>
                    </>
                  ) : (
                    <>
                      <Camera className="h-5 w-5 text-faint" />
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        <Button variant="primary" onClick={() => cameraInput.current?.click()}>
                          Take photo
                        </Button>
                        <Button onClick={() => libraryInput.current?.click()}>
                          <Upload className="h-3.5 w-3.5" /> Add photos
                        </Button>
                      </div>
                      <p className="hidden text-[11.5px] text-faint sm:block">or drop them here</p>
                    </>
                  )}
                </div>
              ) : null}
            </div>

            <input
              ref={cameraInput}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                if (e.target.files) addFiles(e.target.files);
                e.target.value = "";
              }}
            />
            <input
              ref={libraryInput}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files) addFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </section>

          <section className="max-w-3xl">
            <h3 className={SECTION_TITLE}>How it works</h3>
            <ol className="mt-3 grid gap-3 text-[13px] text-muted sm:grid-cols-3">
              <li>
                <span className="font-medium text-ink">1. Photograph it.</span> The board, the chart, your notes. As many
                as you need.
              </li>
              <li>
                <span className="font-medium text-ink">2. AI fills the boxes.</span> Every reading goes in the right
                place. Anything it isn&apos;t sure of is flagged.
              </li>
              <li>
                <span className="font-medium text-ink">3. Check and complete.</span> Look over each section, fix anything
                in a tap, and it&apos;s saved on the job.
              </li>
            </ol>
          </section>
        </div>
      ) : null}

      {step === "review" || saving ? (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-8 pb-10 lg:grid-cols-[minmax(0,1fr)_200px]">
          <div className="min-w-0">
            {/* On the certificate itself (default), one part at a time as cards, or the whole form. */}
            <div className="mb-5 inline-flex rounded-lg border border-line bg-canvas p-0.5" role="tablist" aria-label="Review view">
              {(["certificate", "steps", "list"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  role="tab"
                  aria-selected={view === v}
                  onClick={() => setView(v)}
                  className={`rounded-md px-3 py-1 text-[12.5px] font-medium transition-colors ${
                    view === v ? "bg-paper text-ink shadow-button" : "text-muted hover:text-ink"
                  }`}
                >
                  {v === "certificate" ? "Certificate" : v === "steps" ? "Step by step" : "Whole form"}
                </button>
              ))}
            </div>
            {view === "certificate" ? (
              <CaptureDocument
                certType={certType}
                biz={biz}
                fields={fields}
                flags={flags}
                checked={checked}
                onCheckCard={(id, value) => setCards([id], value)}
                onComplete={complete}
                completeLabel={job ? "Complete & save to job" : "Complete & save"}
                saving={saving}
                {...handlers}
              />
            ) : view === "steps" ? (
              <CaptureSteps
                title={CERT_TYPE_META[certType].full}
                fields={fields}
                flags={flags}
                checked={checked}
                onCheckCard={(id, value) => setCards([id], value)}
                onComplete={complete}
                completeLabel={job ? "Complete & save to job" : "Complete & save"}
                saving={saving}
                {...handlers}
              />
            ) : (
              <CaptureReview fields={fields} flags={flags} checked={checkedSections} photoCount={photos.length} {...handlers} />
            )}
          </div>

          {/* Beside the review on a desktop; under the certificate on a phone, so the part
              you're checking is the first thing on screen. */}
          <aside>
            <div className="space-y-2 lg:sticky lg:top-0">
              <p className={LABEL}>Your photos</p>
              <div className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
                {photos.map((p, i) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setViewing(i)}
                    className="block aspect-[4/3] w-32 shrink-0 overflow-hidden rounded-lg border border-line bg-canvas lg:w-full"
                    aria-label={`View photo ${i + 1}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- local object URLs + static samples */}
                    <img src={p.url} alt={p.name} className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
              <p className="text-[11.5px] text-faint">Open a photo to compare it with the boxes.</p>
              {!demo && job ? (
                <label className="flex items-center gap-2 pt-1 text-[12px] text-muted">
                  <input
                    type="checkbox"
                    checked={keepPhotos}
                    onChange={(e) => setKeepPhotos(e.target.checked)}
                    className="h-3.5 w-3.5 accent-ink"
                  />
                  Keep the photos with the job
                </label>
              ) : null}
            </div>
          </aside>
        </div>
      ) : null}

      {step === "done" ? (
        <div className="max-w-xl space-y-5 pb-10 pt-2">
          <CheckCircle className="h-7 w-7 text-green-600" weight="fill" />
          <div>
            <p className="text-[16px] font-semibold text-ink">
              {demo ? "That's a certificate filled from three photos." : job ? "Saved to the job." : "Certificate saved."}
            </p>
            <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
              {demo ? (
                <>
                  In your account this is now an {certLabel} on the job{job ? ` for ${job.customer}` : ""}, with{" "}
                  {fields.circuits.length} circuits and the photos kept alongside. Open it to sign and download the PDF.
                </>
              ) : (
                <>
                  {certLabel} with {fields.circuits.length} circuit{fields.circuits.length === 1 ? "" : "s"} and{" "}
                  {fields.observations.length} observation{fields.observations.length === 1 ? "" : "s"}
                  {job ? ` on ${job.label}` : ""}.
                  {done && done.photosSaved > 0
                    ? ` ${done.photosSaved} photo${done.photosSaved === 1 ? "" : "s"} kept with the job.`
                    : ""}{" "}
                  Open it to sign and download the PDF.
                </>
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {demo ? (
              <>
                <a href="/signup" target="_top" className={buttonClass("primary")}>
                  Get started
                </a>
                <Button onClick={newCapture}>Try it again</Button>
              </>
            ) : (
              <>
                {done?.certId ? (
                  <Link href={`/dashboard/certificates/${done.certId}`} className={buttonClass("primary")}>
                    Open certificate <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                ) : null}
                {job ? (
                  <Link href={`/dashboard/jobs/${job.id}`} className={buttonClass("utility")}>
                    Open job
                  </Link>
                ) : null}
                <Button onClick={newCapture}>New capture</Button>
              </>
            )}
          </div>
        </div>
      ) : null}

      <PreviewOverlay
        open={viewing !== null}
        onClose={() => setViewing(null)}
        title={viewing !== null ? photos[viewing]?.name ?? "Photo" : "Photo"}
        subtitle={viewing !== null ? `Photo ${viewing + 1} of ${photos.length}` : undefined}
      >
        {viewing !== null && photos[viewing] ? (
          <div className="relative flex items-center justify-center p-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- local object URLs + static samples */}
            <img src={photos[viewing].url} alt={photos[viewing].name} className="max-h-[68vh] w-auto rounded-md" />
            {photos.length > 1 ? (
              <>
                <button
                  type="button"
                  onClick={() => setViewing((v) => (v === null ? v : (v - 1 + photos.length) % photos.length))}
                  className="absolute left-4 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md bg-paper text-ink shadow-button"
                  aria-label="Previous photo"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewing((v) => (v === null ? v : (v + 1) % photos.length))}
                  className="absolute right-4 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md bg-paper text-ink shadow-button"
                  aria-label="Next photo"
                >
                  <ArrowRight className="h-4 w-4" />
                </button>
              </>
            ) : null}
          </div>
        ) : null}
      </PreviewOverlay>
    </>
  );
}
