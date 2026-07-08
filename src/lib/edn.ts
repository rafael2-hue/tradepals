/**
 * Electrical Danger Notification (EDN) template (WEB-343) — the standard one-page
 * notice an electrician leaves when an installation (or part of it) is found in a
 * dangerous or potentially dangerous condition, per BS 7671 / IET Guidance Note 3.
 * Client-safe data + types; the tool fills it in and prints/saves to PDF. Field
 * wording confirmed against the current published GN3 form — adjust if the form
 * revision changes.
 */

export type DangerCode = "C1" | "C2";

export type EdnFields = {
  reference: string;
  date: string;
  time: string;
  // where
  installationAddress: string;
  defectLocation: string;
  // what
  dangerCode: DangerCode;
  dangerousCondition: string;
  adviceActionTaken: string;
  isolationStatus: string;
  // who issued it
  contractorName: string;
  contractorRegistration: string;
  contractorPhone: string;
  contractorEmail: string;
  // who received it
  recipientName: string;
  recipientRole: string;
  recipientContact: string;
};

/** GN3 defect classification — the two codes an EDN is issued against. */
export const DANGER_CODE_META: Record<DangerCode, { label: string; meaning: string; tone: "high" | "med" }> = {
  C1: {
    label: "C1 — Danger present",
    meaning: "Danger present. Risk of injury. Immediate remedial action required.",
    tone: "high",
  },
  C2: {
    label: "C2 — Potentially dangerous",
    meaning: "Potentially dangerous. Urgent remedial action required.",
    tone: "med",
  },
};

export const ISOLATION_OPTIONS = [
  "Affected circuit safely isolated and locked off",
  "Affected equipment isolated and made safe",
  "Whole installation isolated at the main switch",
  "Left energised — occupier advised to keep clear (isolation not possible)",
] as const;

export const DEFAULT_ADVICE =
  "The condition described above has been made safe as far as reasonably practicable. The responsible person / duty holder must arrange for the necessary remedial work to be carried out by a competent person without delay. Until the defect is rectified the affected part of the installation must not be used.";

export function emptyEdn(opts: { contractorName?: string; date: string; time: string }): EdnFields {
  return {
    reference: "",
    date: opts.date,
    time: opts.time,
    installationAddress: "",
    defectLocation: "",
    dangerCode: "C1",
    dangerousCondition: "",
    adviceActionTaken: DEFAULT_ADVICE,
    isolationStatus: ISOLATION_OPTIONS[0],
    contractorName: opts.contractorName ?? "",
    contractorRegistration: "",
    contractorPhone: "",
    contractorEmail: "",
    recipientName: "",
    recipientRole: "Occupier / responsible person",
    recipientContact: "",
  };
}
