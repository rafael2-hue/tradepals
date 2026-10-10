"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera, CheckCircle, ArrowLeft, ArrowRight, Download, Loader2, Sparkles, Upload, X } from "@/lib/icons";
import Button, { buttonClass } from "../Button";
import { HeaderSlot } from "../HeaderSlot";
import PreviewOverlay from "../PreviewOverlay";
import CertTypePicker from "../CertTypePicker";
import CaptureReview from "./CaptureReview";
import CaptureSteps from "./CaptureSteps";
import CaptureDocument from "./CaptureDocument";
import SignaturePad from "../SignaturePad";
import { signatureNote } from "@/lib/cert-signature";
import type { Biz } from "@/components/cert-pdf/CertForms";
import { toast } from "@/lib/toast";
import { createClient } from "@/lib/supabase/client";
import { addDocument } from "@/app/dashboard/documents/actions";
import {
  readCapturePhotos,
  completeCapture,
  captureSpecialistCert,
  loadCopySource,
  startBlankCertificate,
} from "@/app/dashboard/capture/actions";
import { shrinkForUpload, type ShrunkImage } from "@/lib/image-compress";
import {
  CERT_TYPE_META,
  CERT_TYPE_PICK,
  type CertCircuitInput,
  type CertEditFields,
  type CertObservationInput,
  type CertType,
} from "@/lib/certificates-types";
import { isSpecialistType } from "@/lib/specialist-certs";
import {
  CAPTURE_MAX_PHOTOS,
  CAPTURE_PHOTO_HINT,
  isCaptureCertType,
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
  mergeOntoCopy,
  type CaptureCopySource,
  type CaptureCertType,
  type CaptureJobOption,
  type CaptureResult,
  type CaptureSectionId,
} from "@/lib/capture";
import { DEMO_CAPTURE_NOTES, DEMO_CAPTURE_PHOTOS, demoCaptureResult } from "@/lib/capture-demo";
import CaptureNotes from "./CaptureNotes";

/**
 * Capture — photos in, a checked certificate out, saved on the job.
 *
 *   1 · Add     pick the job + certificate, add photos (camera on a phone, drag-drop
 *               on a desktop). Photos stay in the browser until Read.
 *   2 · Read    photos are shrunk in the browser (a phone photo alone would blow the
 *               4 MB action cap), then read together in one AI turn.
 *   3 · Review  the certificate, part by part (CaptureDocument): every part checked by a
 *               person, AI-flagged values called out; the circuits can be ticked in one
 *               go once they've been looked through.
 *   4 · Sign    the electrician signs on the screen, and "Complete and download" saves
 *               it signed and completed on the job and opens the PDF. (Or saves it in
 *               progress, unsigned, to finish in the certificate editor.)
 *   5 · Done    the certificate is on the job and the photos are kept with it.
 *
 * The specialist types (PAT, fire alarm, emergency lighting, EV, solar, battery, DNO)
 * skip 3–4: their photos are read into the type's own fields, the certificate is
 * created on the job and its editor opens to check and complete it.
 *
 * `mode="demo"` is the public demo (/demo/capture): sample photos, a pre-read result,
 * no AI call and nothing saved — and it says so on screen.
 */

type Photo = { id: string; name: string; url: string; file?: File; sample?: boolean };
type Step = "add" | "reading" | "review" | "sign" | "saving" | "done";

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
  initialType = "eicr",
  biz = null,
  copySources = [],
  signerName = "",
}: {
  mode: "live" | "demo";
  jobs: CaptureJobOption[];
  initialJobId: string | null;
  /** `?type=` — the certificate a More tools tile or a search result asked for. */
  initialType?: CertType;
  /** The firm's details for the certificate's title block (the check shows the real form). */
  biz?: Biz;
  /** Earlier certificates a capture can start from (blocks of flats, repeat landlords). */
  copySources?: CaptureCopySource[];
  /** Who's signing: the name on their account, for the signing step. */
  signerName?: string;
}) {
  const demo = mode === "demo";
  const [step, setStep] = useState<Step>("add");
  const [jobId, setJobId] = useState<string>(initialJobId ?? "");
  const router = useRouter();
  const [certType, setCertType] = useState<CertType>(initialType);
  // EICR / EIC / MEIWC are read and checked here, part by part. The specialist types
  // are read into their own fields and checked in their certificate editor.
  const specialist = isSpecialistType(certType);
  const captureType: CaptureCertType = isCaptureCertType(certType) ? certType : "eicr";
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
  // The electrician's own notes from the job (typed, pasted or dictated): read with the photos.
  const [notes, setNotes] = useState(() => (demo ? DEMO_CAPTURE_NOTES : ""));
  const hasNotes = notes.trim().length > 0;
  // Start from an earlier certificate: its board, circuits and supply, none of its readings.
  const [copyFrom, setCopyFrom] = useState("");
  const copySource = copySources.find((c) => c.id === copyFrom) ?? null;
  const canCopy = !demo && copySources.length > 0;
  const [dragging, setDragging] = useState(false);
  const [done, setDone] = useState<{
    certId: string | null;
    photosSaved: number;
    signed: boolean;
    /** The PDF's tab opened (a browser can block it; Download is on the done screen). */
    opened?: boolean;
  } | null>(null);
  // The inspector's signature from the last step (a PNG data URL), and which save is running.
  const [signature, setSignature] = useState<string | null>(null);
  const [savingSigned, setSavingSigned] = useState(false);
  const signRef = useRef<HTMLDivElement>(null);
  const shrunk = useRef<ShrunkImage[]>([]);
  const cameraInput = useRef<HTMLInputElement>(null);
  const libraryInput = useRef<HTMLInputElement>(null);

  const job = jobs.find((j) => j.id === jobId) ?? null;
  const cards = buildCards(fields);
  const allChecked = cards.every((c) => checked.includes(c.id));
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
      toast.info(`Up to ${CAPTURE_MAX_PHOTOS} photos.`);
      return;
    }
    if (files.length > room) toast.info(`Up to ${CAPTURE_MAX_PHOTOS} photos. Added ${room}.`);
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

  /** Keep the shrunk photos on the job (the job owner's `jobs/<id>` folder). Returns how many saved. */
  async function savePhotosToJob(folder: string): Promise<number> {
    const supabase = createClient();
    const stamp = todayISO();
    let saved = 0;
    for (const [i, img] of shrunk.current.entries()) {
      const path = `${folder}/${Date.now()}-capture-${i + 1}.jpg`;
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
    return saved;
  }

  /**
   * Specialist types: read the photos into the type's own fields, create the
   * certificate on the job, keep the photos there, and open its editor to check it.
   * With no photos it starts the certificate blank.
   */
  async function startSpecialist() {
    if (!isSpecialistType(certType) || demo || step === "reading") return;
    setStep("reading");
    try {
      const files = photos.map((p) => p.file).filter((f): f is File => Boolean(f));
      try {
        shrunk.current = files.length ? await shrinkForUpload(files) : [];
      } catch {
        toast.error("A photo couldn't be opened. Try a JPEG or PNG.");
        setStep("add");
        return;
      }
      const res = await captureSpecialistCert({
        certType,
        jobId: jobId || null,
        images: shrunk.current.map((s) => ({ base64: s.base64, mime: s.mime })),
        today: todayISO(),
      });
      if (!res.ok) {
        toast.error(res.error);
        setStep("add");
        return;
      }
      let saved = 0;
      if (keepPhotos && res.photoFolder && shrunk.current.length) {
        saved = await savePhotosToJob(res.photoFolder);
        if (saved < shrunk.current.length) toast.info("Certificate saved. Some photos weren't kept.");
      }
      if (res.warning) toast.info(res.warning);
      else {
        const name = CERT_TYPE_PICK[certType].name;
        toast.success(res.read ? `${name} filled from your photos. Check it and complete.` : `${name} started.`);
      }
      router.push(`/dashboard/certificates/${res.certId}`);
    } catch (e) {
      toast.error(tooBig(e) ? "Photos too large. Try fewer." : "Couldn't read the photos. Try again.");
      setStep("add");
    }
  }

  /**
   * No photos, notes or earlier certificate: start the certificate blank on the job
   * and open it to fill in by hand (Capture is where every certificate begins).
   */
  async function startBlank() {
    if (demo || step === "reading") return;
    setStep("reading");
    const res = await startBlankCertificate({ certType: captureType, jobId: jobId || null });
    if (!res.ok) {
      toast.error(res.error);
      setStep("add");
      return;
    }
    if (res.warning) toast.info(res.warning);
    else toast.success(`${CERT_TYPE_PICK[captureType].name} started.`);
    router.push(`/dashboard/certificates/${res.certId}`);
  }

  async function read() {
    if (specialist) return startSpecialist();
    if (step === "reading") return;
    if (!photos.length && !hasNotes && !copySource) return startBlank();
    setStep("reading");
    try {
      let result: CaptureResult;
      // The certificate this one starts from, if any (loaded first, so a bad pick stops here).
      let base = emptyCertEditFields();
      if (copySource) {
        const src = await loadCopySource(copySource.id);
        if (!src.ok) {
          toast.error(src.error);
          setStep("add");
          return;
        }
        base = src.fields;
      }
      if (copySource && !photos.length && !hasNotes) {
        // Nothing new to read: straight to checking the copy.
        result = { fields: {}, checks: [] };
      } else if (demo) {
        await new Promise((r) => setTimeout(r, 2200));
        result = demoCaptureResult(todayISO());
      } else {
        const files = photos.map((p) => p.file).filter((f): f is File => Boolean(f));
        try {
          shrunk.current = files.length ? await shrinkForUpload(files) : [];
        } catch {
          toast.error("A photo couldn't be opened. Try a JPEG or PNG.");
          setStep("add");
          return;
        }
        const res = await readCapturePhotos({
          certType: captureType,
          images: shrunk.current.map((s) => ({ base64: s.base64, mime: s.mime })),
          notes,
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
      const next = copySource ? mergeOntoCopy(base, result.fields) : mergeCaptureFields(base, result.fields);
      // A copied certificate carries its old customer; the chosen job's customer wins.
      if (job?.customer && (copySource || !next.client_name)) next.client_name = job.customer;
      if (!next.installation_address && job?.address) next.installation_address = job.address;
      // A date input only takes YYYY-MM-DD; anything else would show as blank.
      if (!/^\d{4}-\d{2}-\d{2}$/.test(next.date_of_inspection)) next.date_of_inspection = todayISO();

      setFields(next);
      setFlags(Object.fromEntries(result.checks.map((c) => [checkKey(c), c.reason])));
      setChecked([]);
      setStep("review");
      if (!next.circuits.length) {
        toast.info("No circuits found. Try a clearer photo of the board.");
      }
    } catch (e) {
      toast.error(
        tooBig(e) ? "Photos too large. Try fewer." : "Couldn't read the photos. Try again.",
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

  /* ── 4 · Sign and complete ──────────────────────────────────────────────── */

  /** Every part ticked: on to signing, with their name ready if the photos didn't give one. */
  function toSign() {
    if (!allChecked) return;
    if (!fields.inspector_name.trim() && signerName) setFields((p) => ({ ...p, inspector_name: signerName }));
    setStep("sign");
  }

  // The signing step starts at the top of the page, wherever the check was scrolled to.
  useEffect(() => {
    if (step === "sign") signRef.current?.scrollIntoView({ block: "start" });
  }, [step]);

  /**
   * Save the certificate on the job. Signed, it's saved completed and its PDF opens in
   * a new tab — opened here, inside the tap, so it isn't blocked, and pointed at the PDF
   * once it's saved (as the certificate's Download does). Unsigned, it's saved in progress.
   */
  async function finish(sign: boolean) {
    if (!allChecked || step === "saving") return;
    if (sign && !fields.inspector_name.trim()) {
      toast.error("Add your name.");
      return;
    }
    if (sign && !signature) {
      toast.error("Sign in the box first.");
      return;
    }
    if (demo) {
      setDone({ certId: null, photosSaved: 0, signed: sign });
      setStep("done");
      return;
    }
    const win = sign ? window.open("", "_blank") : null;
    win?.document.write(
      "<!doctype html><title>Preparing…</title><body style='margin:0;font:14px -apple-system,system-ui,sans-serif;color:#555;display:flex;align-items:center;justify-content:center;height:100vh'>Preparing your certificate…</body>",
    );
    setSavingSigned(sign);
    setStep("saving");
    try {
      const res = await completeCapture({
        certType: captureType,
        jobId: jobId || null,
        fields,
        signature: sign ? signature : null,
      });
      if (!res.ok) {
        win?.close();
        toast.error(res.error);
        setStep("sign");
        return;
      }
      if (res.signed && win) win.location.href = `/pdf/certificate/${res.certId}/pdf`;
      else win?.close();
      let saved = 0;
      if (keepPhotos && res.photoFolder && shrunk.current.length) {
        saved = await savePhotosToJob(res.photoFolder);
        if (saved < shrunk.current.length) toast.info("Certificate saved. Some photos weren't kept.");
      }
      if (res.warning) toast.info(res.warning);
      else if (res.signed) toast.success(`${certLabel} signed and complete.`);
      else toast.success(job ? `${certLabel} saved to the job.` : `${certLabel} saved.`);
      setDone({ certId: res.certId, photosSaved: saved, signed: res.signed, opened: Boolean(res.signed && win) });
      setStep("done");
    } catch {
      win?.close();
      toast.error("Couldn't save. Try again.");
      setStep("sign");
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
    setSignature(null);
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
          <Button
            variant="primary"
            onClick={read}
            // Nothing to read starts the certificate blank (any type); the demo can't save one.
            disabled={reading || (demo && (specialist || (!photos.length && !hasNotes && !copySource)))}
            title={demo && specialist ? "Sign up to use this certificate" : undefined}
          >
            {reading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : photos.length || (hasNotes && !specialist) ? (
              <Sparkles className="h-3.5 w-3.5" />
            ) : null}
            {reading
              ? photos.length || (!specialist && (hasNotes || copySource))
                ? "Reading…"
                : "Starting…"
              : photos.length
                ? `Read ${photos.length} photo${photos.length === 1 ? "" : "s"}${hasNotes && !specialist ? " + notes" : ""}`
                : specialist
                  ? "Start without photos"
                  : hasNotes
                    ? "Read notes"
                    : copySource
                      ? "Start from copy"
                      : "Start without photos"}
          </Button>
        ) : step === "review" ? (
          <>
            {/* Phones: a plain back arrow; "Sign and finish" waits at the foot of the
                certificate until every part is ticked, so it isn't a grey button up here. */}
            <Button onClick={backToPhotos} aria-label="Back to photos">
              <ArrowLeft className="h-3.5 w-3.5" /> <span className="hidden lg:inline">Photos</span>
            </Button>
            <span className="hidden lg:contents">
              <Button
                variant="primary"
                onClick={toSign}
                disabled={!allChecked}
                title={allChecked ? undefined : "Tick every part first"}
              >
                <CheckCircle className="h-3.5 w-3.5" /> Sign and finish
              </Button>
            </span>
          </>
        ) : step === "sign" || saving ? (
          <>
            <Button onClick={() => setStep("review")} disabled={saving} aria-label="Back to the check">
              <ArrowLeft className="h-3.5 w-3.5" /> <span className="hidden lg:inline">Check</span>
            </Button>
            <Button variant="primary" onClick={() => finish(true)} disabled={saving}>
              {saving && savingSigned ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5 max-sm:hidden" />
              )}
              Complete and download
            </Button>
          </>
        ) : (
          <Button onClick={newCapture}>New capture</Button>
        )}
      </HeaderSlot>

      {demo ? (
        <p data-demo-note className="mb-6 max-w-3xl text-[12px] leading-relaxed text-faint">
          <span className="mr-1.5 rounded-md border border-line px-1.5 py-0.5 font-medium text-muted">Demo</span>
          Sample photos. Nothing is saved.
        </p>
      ) : null}

      {step === "add" || reading ? (
        <div className="space-y-8 pb-10">
          <section>
            {/* No jobs to pick (none yet, or no access to Jobs): just the certificate. */}
            <h3 className={SECTION_TITLE}>{jobs.length > 0 ? "Job and certificate" : "Certificate"}</h3>
            {/* From a tablet up the two boxes sit on the photo grid's four columns (two
                each), so their edges line up with the photos below. */}
            <div className="mt-3 grid gap-3 sm:grid-cols-2 md:grid-cols-4">
              {jobs.length > 0 ? (
                <label className="flex flex-col gap-1.5 md:col-span-2">
                  <span className={LABEL}>Job</span>
                  <select className={FIELD} value={jobId} onChange={(e) => setJobId(e.target.value)} disabled={reading}>
                    <option value="">No job</option>
                    {jobs.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.label}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              <div className="flex min-w-0 flex-col gap-1.5 md:col-span-2">
                <span className={LABEL}>{jobs.length > 0 ? "Certificate" : "Type"}</span>
                <CertTypePicker value={certType} onChange={setCertType} disabled={reading} />
              </div>
              {canCopy && !specialist ? (
                <label className="flex flex-col gap-1.5 sm:col-span-2 md:col-span-4">
                  <span className={LABEL}>Start from a previous certificate</span>
                  <select
                    className={FIELD}
                    value={copyFrom}
                    disabled={reading}
                    onChange={(e) => {
                      setCopyFrom(e.target.value);
                      const src = copySources.find((c) => c.id === e.target.value);
                      if (src) setCertType(src.type);
                    }}
                  >
                    <option value="">No, start fresh</option>
                    {copySources.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  {copySource ? (
                    <span className="text-[12px] text-faint">
                      Copies the board, circuits, supply and your details. Readings, defects, address and date come from
                      today.
                    </span>
                  ) : null}
                </label>
              ) : null}
            </div>
            {specialist || !demo ? (
              <p className="mt-2.5 max-w-3xl text-[12px] leading-relaxed text-faint">
                {!specialist
                  ? `Your photos are read into the ${CERT_TYPE_PICK[certType].name} and you check each part. No photos? Start it blank and fill it in yourself.`
                  : demo
                    ? "Sign up to use this certificate. The demo fills an EICR."
                    : `Your photos are read into the ${CERT_TYPE_PICK[certType].name} certificate${
                        job ? ", it's saved to the job," : ""
                      } and it opens for you to check and complete. No photos? Start it blank.`}
              </p>
            ) : null}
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
              {CAPTURE_PHOTO_HINT[certType]} Up to {CAPTURE_MAX_PHOTOS}.
            </p>

            {reading ? (
              <p className="mt-3 flex items-center gap-2 text-[13px] font-medium text-ink">
                <Loader2 className="h-4 w-4 animate-spin" />
                {photos.length ? "Reading… about 20 seconds" : "Starting the certificate…"}
              </p>
            ) : null}

            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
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
                      className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-md bg-paper text-muted transition-colors hover:text-red-600"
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
                  } ${photos.length === 0 ? "col-span-2 md:col-span-4 md:aspect-auto md:min-h-[220px]" : ""}`}
                >
                  {demo ? (
                    <>
                      <p className="text-[12px] text-muted">Sign up to use your own photos.</p>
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
                      <p className="hidden text-[11.5px] text-faint sm:block">or drop here</p>
                    </>
                  )}
                </div>
              ) : null}
            </div>

            {/* Specialist types go straight to their editor, so the choice is made here. */}
            {specialist && !demo && job && photos.length > 0 ? (
              <label className="mt-3 flex items-center gap-2 text-[12px] text-muted">
                <input
                  type="checkbox"
                  checked={keepPhotos}
                  onChange={(e) => setKeepPhotos(e.target.checked)}
                  disabled={reading}
                  className="h-3.5 w-3.5 accent-ink"
                />
                Keep photos on job
              </label>
            ) : null}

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

          {specialist ? null : (
            <CaptureNotes value={notes} onChange={setNotes} disabled={reading} demo={demo} />
          )}

        </div>
      ) : null}

      {step === "review" ? (
        // From a tablet up the certificate takes the full width: the photos sit in the
        // row above it, not in a column beside it. While the desktop edit panel is open
        // (CaptureDocument, [data-capture-panel]) everything here makes room for it, so
        // the panel sits beside the page instead of over it.
        <div className="grid grid-cols-[minmax(0,1fr)] gap-8 pb-10 [--capture-panel:clamp(320px,30vw,400px)] md:block has-[[data-capture-panel]]:pr-[calc(var(--capture-panel)+24px)]">
          <div className="min-w-0">
            <div className="mb-4 hidden flex-wrap items-center gap-x-4 gap-y-2 md:flex">
              {/* On the certificate itself (default), one part at a time as cards, or the whole form. */}
              <div className="hidden shrink-0 gap-0.5 lg:inline-flex" role="tablist" aria-label="Review view">
                {(["certificate", "steps", "list"] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    role="tab"
                    aria-selected={view === v}
                    onClick={() => setView(v)}
                    className={`rounded-md px-3 py-1 text-[12.5px] font-medium transition-colors ${
                      view === v ? "bg-ink/5 text-ink" : "text-muted hover:bg-ink/5 hover:text-ink"
                    }`}
                  >
                    {v === "certificate" ? "Certificate" : v === "steps" ? "Steps" : "Form"}
                  </button>
                ))}
              </div>
              <div className="ml-auto flex min-w-0 items-center gap-3">
                {!demo && job ? (
                  <label className="flex shrink-0 items-center gap-2 text-[12px] text-muted">
                    <input
                      type="checkbox"
                      checked={keepPhotos}
                      onChange={(e) => setKeepPhotos(e.target.checked)}
                      className="h-3.5 w-3.5 accent-ink"
                    />
                    Keep photos on job
                  </label>
                ) : null}
                <span className={`${LABEL} shrink-0`}>Your photos</span>
                <div className="flex min-w-0 gap-1.5 overflow-x-auto">
                  {photos.map((p, i) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setViewing(i)}
                      className="block h-10 w-[54px] shrink-0 overflow-hidden rounded-md border border-line bg-canvas transition-opacity hover:opacity-80"
                      aria-label={`View photo ${i + 1}`}
                      title={p.sample ? p.name : `Photo ${i + 1}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- local object URLs + static samples */}
                      <img src={p.url} alt={p.name} className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
            {view === "certificate" ? (
              <CaptureDocument
                certType={captureType}
                biz={biz}
                fields={fields}
                flags={flags}
                checked={checked}
                onCheckCard={(id, value) => setCards([id], value)}
                onCheckAll={(ids) => setCards(ids, true)}
                onComplete={toSign}
                completeLabel="Sign and finish"
                saving={false}
                {...handlers}
              />
            ) : view === "steps" ? (
              <CaptureSteps
                title={CERT_TYPE_META[captureType].full}
                fields={fields}
                flags={flags}
                checked={checked}
                onCheckCard={(id, value) => setCards([id], value)}
                onCheckAll={(ids) => setCards(ids, true)}
                onComplete={toSign}
                completeLabel="Sign and finish"
                saving={false}
                {...handlers}
              />
            ) : (
              <CaptureReview fields={fields} flags={flags} checked={checkedSections} photoCount={photos.length} {...handlers} />
            )}
          </div>

          {/* Phones: under the certificate, so the part you're checking is the first
              thing on screen. (Tablet and up: in the row above the certificate.) */}
          <aside className="md:hidden">
            <div className="space-y-2">
              <p className={LABEL}>Your photos</p>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {photos.map((p, i) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setViewing(i)}
                    className="block aspect-[4/3] w-32 shrink-0 overflow-hidden rounded-lg border border-line bg-canvas"
                    aria-label={`View photo ${i + 1}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- local object URLs + static samples */}
                    <img src={p.url} alt={p.name} className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
              {!demo && job ? (
                <label className="flex items-center gap-2 pt-1 text-[12px] text-muted">
                  <input
                    type="checkbox"
                    checked={keepPhotos}
                    onChange={(e) => setKeepPhotos(e.target.checked)}
                    className="h-3.5 w-3.5 accent-ink"
                  />
                  Keep photos on job
                </label>
              ) : null}
            </div>
          </aside>
        </div>
      ) : null}

      {step === "sign" || saving ? (
        <div ref={signRef} className="max-w-xl scroll-mt-4 space-y-6 pb-10">
          <div>
            <h3 className={SECTION_TITLE}>Sign the certificate</h3>
            <p className="mt-0.5 text-[12px] text-faint">
              {certLabel} · {fields.circuits.length} circuit{fields.circuits.length === 1 ? "" : "s"} · every part
              checked
            </p>
          </div>
          <label className="flex flex-col gap-1.5">
            <span className={LABEL}>Your name</span>
            <input
              className={FIELD}
              value={fields.inspector_name}
              onChange={(e) => setFields((p) => ({ ...p, inspector_name: e.target.value }))}
              disabled={saving}
              autoComplete="name"
            />
          </label>
          <div>
            <p className={`${LABEL} mb-1.5`}>Signature</p>
            <SignaturePad value={signature} onChange={setSignature} disabled={saving} />
            <p className="mt-2 text-[12px] text-faint">{signatureNote(captureType)}</p>
          </div>
          <Button onClick={() => finish(false)} disabled={saving} className="-ml-3">
            {saving && !savingSigned ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            Save without signing
          </Button>
        </div>
      ) : null}

      {step === "done" ? (
        <div className="max-w-xl space-y-5 pb-10 pt-2">
          <CheckCircle className="h-7 w-7 text-green-600" weight="fill" />
          <div>
            <p className="text-[16px] font-semibold text-ink">
              {done?.signed
                ? "Signed and complete."
                : demo
                  ? "Certificate filled."
                  : job
                    ? "Saved to the job."
                    : "Certificate saved."}
            </p>
            <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
              {certLabel} · {fields.circuits.length} circuit{fields.circuits.length === 1 ? "" : "s"}
              {!demo && done && done.photosSaved > 0 ? ` · ${done.photosSaved} photo${done.photosSaved === 1 ? "" : "s"} kept` : ""}
              {done?.signed
                ? demo
                  ? ". With an account, the PDF downloads now."
                  : done.opened
                    ? ". The PDF is open in a new tab."
                    : "."
                : ". Open it to sign and download."}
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
                {done?.certId && done.signed ? (
                  <a
                    href={`/pdf/certificate/${done.certId}/pdf`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={buttonClass("primary")}
                  >
                    <Download className="h-3.5 w-3.5" /> Download
                  </a>
                ) : null}
                {done?.certId ? (
                  <Link
                    href={`/dashboard/certificates/${done.certId}`}
                    className={buttonClass(done.signed ? "utility" : "primary")}
                  >
                    Open <ArrowRight className="h-3.5 w-3.5" />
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
                  className="absolute left-4 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md bg-paper text-ink"
                  aria-label="Previous photo"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewing((v) => (v === null ? v : (v + 1) % photos.length))}
                  className="absolute right-4 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md bg-paper text-ink"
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
