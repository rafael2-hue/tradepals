/** Client-safe quote types (WEB-39). */
export type QuoteStage = "estimate" | "official";

export const QUOTE_STAGE_META: Record<QuoteStage, { label: string; tone: string }> = {
  estimate: { label: "Estimate", tone: "bg-amber-50 text-amber-700" },
  official: { label: "Official quote", tone: "bg-brand-50 text-brand-700" },
};

export type QuoteRow = {
  id: string;
  customer: string;
  stage: QuoteStage;
  value: number;
  invoiced: boolean;
  createdAt: string | null;
};
