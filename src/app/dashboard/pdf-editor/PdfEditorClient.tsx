"use client";

import dynamic from "next/dynamic";
import { Loader2 } from "@/lib/icons";

// react-pdf is browser-only (pdf.js worker) — load the editor client-side only.
const PdfEditor = dynamic(() => import("@/components/dashboard/PdfEditor"), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-[300px] items-center justify-center text-faint">
      <Loader2 className="h-5 w-5 animate-spin" />
    </div>
  ),
});

export default function PdfEditorClient() {
  return <PdfEditor />;
}
