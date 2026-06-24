/** Client-safe quote types (WEB-39). */
import type { StatusKind } from "@/lib/status";

export type QuoteStage = "estimate" | "official";

export const QUOTE_STAGE_META: Record<QuoteStage, { label: string; kind: StatusKind }> = {
  estimate: { label: "Estimate", kind: "todo" },
  official: { label: "Official quote", kind: "in_progress" },
};

export type QuoteRow = {
  id: string;
  customer: string;
  stage: QuoteStage;
  value: number;
  invoiced: boolean;
  createdAt: string | null;
};
