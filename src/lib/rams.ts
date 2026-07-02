/**
 * RAMS tool (WEB-300) — a standard electrical Risk Assessment + Method Statement
 * template. Client-safe data + helpers; the tool fills it in and prints to PDF.
 * Generic defaults the electrician tailors per job — not a substitute for a
 * site-specific assessment.
 */

export type RiskRow = {
  hazard: string;
  whoAtRisk: string;
  likelihood: number; // 1–5
  severity: number; // 1–5
  controls: string;
};

export const DEFAULT_HAZARDS: RiskRow[] = [
  {
    hazard: "Electric shock / contact with live parts",
    whoAtRisk: "Electrician, others on site",
    likelihood: 3, severity: 5,
    controls: "Safe isolation (switch off, lock off, prove dead with a GS38 tester proved on a known source); no live working unless unavoidable and separately risk-assessed.",
  },
  {
    hazard: "Working at height (ladders / steps / towers)",
    whoAtRisk: "Electrician",
    likelihood: 3, severity: 4,
    controls: "Inspected access equipment, three points of contact, secure/level footing, avoid overreaching, tower guardrails fitted.",
  },
  {
    hazard: "Manual handling",
    whoAtRisk: "Electrician",
    likelihood: 3, severity: 2,
    controls: "Assess loads, team-lift heavy items, use trolley/aids, correct kinetic technique.",
  },
  {
    hazard: "Dust / debris (chasing, drilling, cutting)",
    whoAtRisk: "Electrician, occupants",
    likelihood: 3, severity: 2,
    controls: "On-tool dust extraction, FFP3 masks, eye protection, dust sheets, ventilate the area.",
  },
  {
    hazard: "Asbestos-containing materials (pre-2000 buildings)",
    whoAtRisk: "Electrician, occupants",
    likelihood: 2, severity: 5,
    controls: "Check the asbestos register before drilling/chasing; stop and report suspect materials; do not disturb; licensed removal if required.",
  },
  {
    hazard: "Use of hand / power tools",
    whoAtRisk: "Electrician",
    likelihood: 2, severity: 3,
    controls: "PAT-tested 110V or battery tools, guards fitted, RCD protection, trained and competent use.",
  },
  {
    hazard: "Slips, trips and falls",
    whoAtRisk: "Everyone on site",
    likelihood: 3, severity: 2,
    controls: "Keep the work area tidy, manage trailing cables, cordon off the area, maintain good lighting.",
  },
  {
    hazard: "Fire (hot works / overloaded supplies)",
    whoAtRisk: "Everyone on site",
    likelihood: 2, severity: 5,
    controls: "Hot-works permit where needed, extinguisher to hand, no overloaded supplies, keep combustibles clear.",
  },
];

export const DEFAULT_METHOD: string[] = [
  "Arrive on site, sign in, and review the site rules and this RAMS with all operatives.",
  "Identify and agree the safe isolation point; obtain a permit to work if required.",
  "Safely isolate the circuit/installation: switch off, lock off, and prove dead with a GS38-compliant tester (proved on a known source before and after).",
  "Erect signage and barriers around the work area and lay out dust protection.",
  "Carry out the electrical works in line with BS 7671 and manufacturer instructions.",
  "Inspect and test the completed work and record the results.",
  "Re-energise, functionally test, and confirm safe operation.",
  "Clean the work area, remove waste, and hand back to the client with certification.",
];

export const DEFAULT_PPE = [
  "Safety boots",
  "Hi-vis",
  "Eye protection",
  "Gloves",
  "Ear defenders",
  "Dust mask (FFP3)",
  "Hard hat",
];

export function riskScore(likelihood: number, severity: number): number {
  return (likelihood || 0) * (severity || 0);
}

export function riskBand(score: number): { label: string; tone: "low" | "med" | "high" } {
  if (score <= 6) return { label: "Low", tone: "low" };
  if (score <= 12) return { label: "Medium", tone: "med" };
  return { label: "High", tone: "high" };
}
