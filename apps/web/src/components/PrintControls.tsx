"use client";

/** Print / Save-as-PDF bar for the standalone /pdf/* documents. Hidden in the
 *  actual printout via print:hidden. */
export default function PrintControls() {
  return (
    <div className="mb-6 flex items-center gap-3 print:hidden">
      <button
        onClick={() => window.print()}
        className="h-[44px] rounded-full bg-primary px-5 text-[14px] font-medium text-white hover:bg-primary-hover"
      >
        Print / Save as PDF
      </button>
      <button onClick={() => window.close()} className="text-[14px] text-muted hover:text-ink">
        Close
      </button>
    </div>
  );
}
