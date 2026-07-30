/**
 * UK electrician-training funding routes, and the matcher that decides which one a
 * visitor qualifies for (docs/copy/training.md, docs/ecosystem-incentives.md).
 *
 * Shared by the /training form, the /training/funding reference page and the lead
 * server action, so the rules live in exactly one place. Every figure here was read
 * from the awarding source on the date in `checked` — re-verify before changing a
 * number, and move the date when you do. Funding rules change at the start of the
 * academic year (1 August).
 */

export const FUNDING_CHECKED = "30 July 2026";

export type AgeBand = "16-18" | "19-23" | "24+";
export type LowIncome = "yes" | "no" | "unsure";
export type HasL3 = "yes" | "no" | "unsure";

export type SchemeId =
  | "apprenticeship"
  | "free_courses_for_jobs"
  | "first_l3"
  | "skills_bootcamp"
  | "advanced_learner_loan";

export type Scheme = {
  id: SchemeId;
  name: string;
  /** One line for a card. */
  who: string;
  /** What the money actually covers. */
  pays: string;
  /** The honest limitation — always shown, never buried. */
  caveat: string;
  /** True funding, vs a loan that defers the fee. */
  isGrant: boolean;
  source: { label: string; href: string };
};

export const SCHEMES: Record<SchemeId, Scheme> = {
  apprenticeship: {
    id: "apprenticeship",
    name: "Funded apprenticeship",
    who: "Aged 16–24, working for an employer that does not pay the apprenticeship levy",
    pays:
      "From 1 August 2026 the government funds 100% of training and assessment, up to the funding band maximum. The employer pays nothing.",
    caveat:
      "You need an employer before you can start. That is the real bottleneck, not the funding — we help place you.",
    isGrant: true,
    source: {
      label: "GOV.UK — apprenticeship funding",
      href: "https://www.gov.uk/government/publications/apprenticeship-funding/apprenticeship-funding",
    },
  },
  free_courses_for_jobs: {
    id: "free_courses_for_jobs",
    name: "Free Courses for Jobs",
    who: "Adults earning under £25,750 a year who do not already hold a full Level 3",
    pays: "Full Level 3 tuition, paid by the government. Not a loan.",
    caveat:
      "It covers tuition, not tools, exam re-sits or scheme registration. Course availability varies by provider.",
    isGrant: true,
    source: {
      label: "GOV.UK — Free Courses for Jobs",
      href: "https://www.gov.uk/guidance/free-courses-for-jobs",
    },
  },
  first_l3: {
    id: "first_l3",
    name: "First Level 3, aged 19–23",
    who: "Aged 19–23 and this would be your first full Level 3 qualification",
    pays: "Free tuition at an FE college.",
    caveat: "FE colleges only, and it is a one-time entitlement — it does not apply to a second Level 3.",
    isGrant: true,
    source: {
      label: "GOV.UK — free courses for adults",
      href: "https://www.gov.uk/further-education-courses/financial-help",
    },
  },
  skills_bootcamp: {
    id: "skills_bootcamp",
    name: "Skills Bootcamp",
    who: "Adults, where one is running in your region",
    pays: "Free, 12–16 weeks, funded by the Department for Education.",
    caveat:
      "Availability for electrical is patchy — many regions run none, and places fill fast. A bootcamp rarely covers the full qualification on its own.",
    isGrant: true,
    source: {
      label: "GOV.UK — Skills Bootcamps",
      href: "https://www.gov.uk/guidance/skills-bootcamps",
    },
  },
  advanced_learner_loan: {
    id: "advanced_learner_loan",
    name: "Advanced Learner Loan",
    who: "Aged 19 or over, studying Level 3 or above at an approved provider",
    pays: "Covers the course fee.",
    caveat:
      "This is a loan, not a grant. It defers the cost and carries interest — you repay it. We list it last on purpose.",
    isGrant: false,
    source: {
      label: "GOV.UK — Advanced Learner Loan",
      href: "https://www.gov.uk/advanced-learner-loan",
    },
  },
};

/** Card order on /training and /training/funding: grants first, loan last. */
export const SCHEME_ORDER: SchemeId[] = [
  "apprenticeship",
  "free_courses_for_jobs",
  "first_l3",
  "skills_bootcamp",
  "advanced_learner_loan",
];

export type Answers = {
  ageBand: AgeBand;
  lowIncome: LowIncome;
  hasL3: HasL3;
};

export type Match = {
  /** Grant-funded routes the answers qualify for, best first. */
  likely: SchemeId[];
  /** Worth checking, but conditional on something we can't ask in a form. */
  possible: SchemeId[];
  /** Plain-English summary shown to the visitor. */
  headline: string;
};

/**
 * Decide which routes apply. Deliberately generous on `unsure` — an "unsure" answer
 * moves a scheme into `possible` rather than dropping it, because a wrongly excluded
 * grant costs the visitor thousands and costs us a lead.
 */
export function matchFunding({ ageBand, lowIncome, hasL3 }: Answers): Match {
  const likely: SchemeId[] = [];
  const possible: SchemeId[] = [];

  // Apprenticeship: age-gated only. 16-24 covers the 16-18 and 19-23 bands outright;
  // a 24+ answer can still be 24 exactly, so it stays possible rather than excluded.
  if (ageBand === "16-18" || ageBand === "19-23") likely.push("apprenticeship");
  else possible.push("apprenticeship");

  // Free Courses for Jobs: income + no prior L3.
  const noL3 = hasL3 === "no";
  const maybeNoL3 = hasL3 === "unsure";
  if (lowIncome === "yes" && noL3) likely.push("free_courses_for_jobs");
  else if (lowIncome !== "no" && !(hasL3 === "yes")) possible.push("free_courses_for_jobs");

  // First full L3 at 19-23.
  if (ageBand === "19-23" && noL3) likely.push("first_l3");
  else if (ageBand === "19-23" && maybeNoL3) possible.push("first_l3");

  // Bootcamps are regional; we can never confirm from a postcode alone.
  possible.push("skills_bootcamp");

  // The loan is a fallback, never a match.
  if (likely.length === 0) possible.push("advanced_learner_loan");

  const headline =
    likely.length > 0
      ? `You look eligible for ${likely.length === 1 ? "a funded route" : `${likely.length} funded routes`}.`
      : "No grant route matched your answers outright — but there are options worth checking.";

  return { likely, possible, headline };
}

export const AGE_BANDS: { value: AgeBand; label: string }[] = [
  { value: "16-18", label: "16 to 18" },
  { value: "19-23", label: "19 to 23" },
  { value: "24+", label: "24 or over" },
];

export const YES_NO_UNSURE: { value: "yes" | "no" | "unsure"; label: string }[] = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
  { value: "unsure", label: "Not sure" },
];
