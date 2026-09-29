/** Client-safe integration types + provider list (WEB-43). */
export type IntegrationProvider = "freeagent" | "xero" | "quickbooks";
export type IntegrationStatus = "connected" | "broken" | "disconnected";

export type IntegrationRow = {
  provider: IntegrationProvider;
  status: IntegrationStatus;
  accountId: string | null;
  updatedAt: string | null;
};

export const PROVIDERS: { id: IntegrationProvider; name: string; blurb: string }[] = [
  { id: "xero", name: "Xero", blurb: "Push paid invoices straight into Xero." },
  { id: "quickbooks", name: "QuickBooks", blurb: "Sync invoices + payments to QuickBooks Online." },
  { id: "freeagent", name: "FreeAgent", blurb: "Send paid invoices through to FreeAgent." },
];
