"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";

/** Accepts a bare code, a slug, or a full pasted link and returns the slug. */
function normalizeCode(raw: string): string {
  let v = raw.trim();
  try {
    if (v.includes("://") || v.toLowerCase().includes("tradepals.co")) {
      const u = new URL(v.includes("://") ? v : `https://${v}`);
      const segs = u.pathname.split("/").filter(Boolean);
      v = segs[0] ?? "";
    }
  } catch {
    /* not a URL, use what was typed */
  }
  return v.replace(/^\/+|\/+$/g, "").toLowerCase();
}

export default function CustomerQuoteEntry() {
  const router = useRouter();
  const [code, setCode] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const c = normalizeCode(code);
    if (c) router.push(`/${c}`);
  };

  return (
    <div>
      <p className="text-[14px] font-medium text-ink">
        Got a code from your electrician?
      </p>
      <form onSubmit={submit} className="mt-3 flex max-w-md gap-2">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Paste your code or link"
          aria-label="Your electrician's code or link"
          autoComplete="off"
          className="h-11 flex-1 rounded-full border border-line bg-canvas px-4 text-[14px] text-ink outline-none transition focus:border-brand-400 focus:bg-paper focus:ring-4 focus:ring-brand-500/10"
        />
        <button
          type="submit"
          disabled={!code.trim()}
          className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-brand-500 px-4 text-[14px] font-medium text-white shadow-soft transition-colors duration-200 hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Get quote
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
