"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Upload, Loader2 } from "lucide-react";
import { uploadLogo } from "@/app/dashboard/settings/actions";

function Slot({ label, kind, url }: { label: string; kind: "company" | "invoice"; url: string | null }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("kind", kind);
    start(async () => {
      const res = await uploadLogo(fd);
      if (res.error) setError(res.error);
      else router.refresh();
    });
    e.target.value = "";
  }

  return (
    <div className="flex items-center gap-4">
      <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-canvas">
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={label} className="h-full w-full object-contain" />
        ) : (
          <span className="text-[11px] text-faint">None</span>
        )}
      </div>
      <div className="min-w-0">
        <p className="text-[14px] font-medium text-ink">{label}</p>
        <button
          onClick={() => inputRef.current?.click()}
          disabled={pending}
          className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-3 py-1.5 text-[13px] font-medium text-ink hover:bg-canvas disabled:opacity-60"
        >
          {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
          {url ? "Replace" : "Upload"}
        </button>
        {error ? <p className="mt-1 text-[12px] text-red-600">{error}</p> : null}
      </div>
      <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={onPick} className="hidden" />
    </div>
  );
}

/** Company + invoice logo uploads (WEB-54) → avatars bucket + electricians row. */
export default function LogoUpload({
  companyUrl,
  invoiceUrl,
}: {
  companyUrl: string | null;
  invoiceUrl: string | null;
}) {
  return (
    <div className="rounded-[22px] border border-line bg-paper p-5 shadow-soft sm:p-6">
      <h2 className="text-[16px] font-semibold text-ink">Logos</h2>
      <p className="mt-0.5 text-[13px] text-faint">PNG, JPG or WebP, up to 5MB. Shown on your invoices + quotes.</p>
      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:gap-8">
        <Slot label="Company logo" kind="company" url={companyUrl} />
        <Slot label="Invoice logo" kind="invoice" url={invoiceUrl} />
      </div>
    </div>
  );
}
