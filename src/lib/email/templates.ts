/**
 * Transactional email template builders + a registry the QA harness renders
 * (WEB-358, under WEB-282).
 *
 * Each builder is a pure `(data, surface) => { subject, html }` function that
 * mirrors an edge-fn template, with the WEB-283 / WEB-285 surface-aware copy
 * baked in: the "web" variant links to the control center and drops all
 * "download the app" language; the "mobile" variant keeps the App Store /
 * "open the app" flow. Composing from `./shared.ts` keeps brand + links in one
 * place.
 *
 * Coverage note: `EMAIL_TEMPLATES` are the templates with a canonical builder
 * in this shared web module today (send-staff-invite, send-verification-email,
 * send-referral ×2) — they render + test-send. The remaining emails (invoice,
 * quote, receipt, certificate, password-reset, feedback) still live only in the
 * mobile-repo edge functions and are listed in `PENDING_TEMPLATES` below so the
 * harness accounts for EVERY email, not just the previewable ones. When a
 * builder is ported into `./shared.ts`, move it from `PENDING_TEMPLATES` to a
 * real `EmailTemplate` and the harness previews it automatically — that is the
 * whole point of the registry.
 */

import {
  type EmailSurface,
  C,
  esc,
  shell,
  ctaButton,
  fieldLabel,
  brandFooter,
  surfaceCta,
  WEB_APP_URL,
  SITE_URL,
} from "./shared";

export interface RenderedEmail {
  subject: string;
  html: string;
}

export interface EmailTemplate {
  id: string;
  name: string;
  /** One-line description of when this email fires. */
  description: string;
  category: "Team" | "Auth" | "Referrals";
  /** The edge fn / server path this mirrors, for the reviewer. */
  source: string;
  /** Human-readable sample inputs shown alongside the preview. */
  sample: { label: string; value: string }[];
  render: (surface: EmailSurface) => RenderedEmail;
}

const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? "";

/* ─────────────────────────── staff invite ─────────────────────────── */

function staffInvite(
  data: { businessName: string; inviterName: string; role: "admin" | "employee"; to: string },
  surface: EmailSurface,
): RenderedEmail {
  const roleLabel = data.role === "admin" ? "an admin" : "a team member";
  const jobsLine =
    surface === "web"
      ? "Jobs dispatched to you will appear in your account."
      : "Jobs dispatched to you will land straight in your app.";
  const steps =
    surface === "web"
      ? [
          `Sign in to TradePals at <strong>${esc(WEB_APP_URL.replace(/^https?:\/\//, ""))}</strong>.`,
          `Use <strong>this email address</strong> (${esc(data.to)}) to sign in.`,
          `You'll be linked to ${esc(data.businessName)} automatically, and assigned jobs will appear in your account.`,
        ]
      : [
          "Download TradePals from the App Store.",
          `Sign up using <strong>this email address</strong> (${esc(data.to)}).`,
          `You'll be linked to ${esc(data.businessName)} automatically, and assigned jobs will appear in your list.`,
        ];
  const cta =
    surface === "web"
      ? ctaButton(surfaceCta("web", { webPath: "" }), "Go to TradePals")
      : ctaButton(surfaceCta("mobile", {}), "Get TradePals");

  const html = shell(`
    <h1 style="font-size:24px;font-weight:700;color:${C.ink};margin:0 0 8px;">You're invited to join ${esc(
      data.businessName,
    )}</h1>
    <p style="font-size:16px;color:${C.body};line-height:24px;margin:0 0 20px;">
      <strong>${esc(data.inviterName)}</strong> has added you as ${roleLabel} on TradePals — the workflow tool for tradesmen. ${jobsLine}
    </p>
    <div style="background:${C.fill};border-radius:12px;padding:20px;margin:0 0 24px;">
      ${fieldLabel("How to join")}
      <ol style="margin:8px 0 0;padding:0 0 0 20px;font-size:14px;color:${C.body};line-height:22px;">
        ${steps.map((s) => `<li style="margin:0 0 6px;">${s}</li>`).join("")}
      </ol>
    </div>
    ${cta}
    <p style="font-size:12px;color:${C.muted};margin:24px 0 0;line-height:18px;">
      If you didn't expect this, you can ignore this email — nothing happens until you sign up with this address.
    </p>
    ${brandFooter()}
  `);

  return {
    subject: `${data.inviterName} added you to ${data.businessName} on TradePals`,
    html,
  };
}

/* ───────────────────────── verification code ───────────────────────── */

function verificationCode(
  data: { code: string },
  surface: EmailSurface,
): RenderedEmail {
  const where =
    surface === "web"
      ? "Enter this code in TradePals to verify your account:"
      : "Enter this code in the TradePals app to verify your account:";

  const html = shell(
    `
    <h1 style="font-size:24px;font-weight:700;color:${C.ink};margin:0 0 8px;">Verification Code</h1>
    <p style="font-size:16px;color:${C.body};line-height:24px;margin:0 0 32px;">${where}</p>
    <div style="background:${C.fill};border-radius:12px;padding:24px;text-align:center;margin:0 0 32px;">
      <span style="font-size:36px;font-weight:700;letter-spacing:8px;color:${C.ink};">${esc(
        data.code,
      )}</span>
    </div>
    <p style="font-size:14px;color:${C.muted};line-height:20px;margin:0;">
      This code expires in 10 minutes. If you didn't request this, you can safely ignore this email.
    </p>
    ${brandFooter()}
  `,
    480,
  );

  return { subject: "Your TradePals Verification Code", html };
}

/* ───────────────────────── referral: shared bits ───────────────────── */

function locationBlock(address: string, lat: number, lng: number): string {
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  const mapImg = MAPBOX_TOKEN
    ? `<a href="${mapsUrl}" style="text-decoration:none;"><img src="https://api.mapbox.com/styles/v1/mapbox/streets-v12/static/pin-s+007aff(${lng},${lat})/${lng},${lat},15,0/560x240@2x?access_token=${MAPBOX_TOKEN}" alt="Map of the job location" width="100%" style="display:block;width:100%;border-radius:10px;border:1px solid ${C.line};margin:0 0 10px;" /></a>`
    : "";
  return `
      ${fieldLabel("Location")}
      <p style="margin:0 0 10px;font-size:14px;color:${C.bodyStrong};line-height:20px;">${esc(address)}</p>
      ${mapImg}
      <a href="${mapsUrl}" style="display:inline-block;font-size:14px;color:${C.blue};text-decoration:none;font-weight:600;">View on map &rarr;</a>`;
}

function jobBox(customerName: string, jobSummary: string, address: string, lat: number, lng: number): string {
  return `
    <div style="background:${C.fill};border-radius:12px;padding:20px;margin:0 0 24px;">
      ${fieldLabel("Customer")}
      <p style="margin:0 0 12px;font-size:16px;font-weight:600;color:${C.ink};">${esc(customerName)}</p>
      ${fieldLabel("Job")}
      <p style="margin:0 0 12px;font-size:14px;color:${C.bodyStrong};line-height:20px;">${esc(jobSummary)}</p>
      ${locationBlock(address, lat, lng)}
    </div>`;
}

/* ─────────────────────── referral: invite (no account) ─────────────── */

function referralInvite(
  data: {
    referrerName: string;
    customerName: string;
    jobSummary: string;
    note: string | null;
    address: string;
    lat: number;
    lng: number;
    inviteUrl: string;
    commissionRate: number;
  },
  surface: EmailSurface,
): RenderedEmail {
  const pct = Math.round(data.commissionRate * 100);
  const steps =
    surface === "web"
      ? [
          "Click the blue <strong>Claim this lead</strong> button above.",
          `Sign up (or sign in) at <strong>${esc(WEB_APP_URL.replace(/^https?:\/\//, ""))}</strong> with this email.`,
          `The lead from ${esc(data.referrerName)} appears in your Jobs list automatically.`,
          `Quote, visit and invoice as normal — TradePals deducts the ${pct}% referral fee automatically when the customer pays.`,
        ]
      : [
          "Tap the blue <strong>Claim this lead</strong> button above.",
          "If you don't already have TradePals, install it when prompted.",
          `Open the app — your invite is auto-claimed and the lead from ${esc(data.referrerName)} lands on your home screen.`,
          `Quote, visit and invoice as normal — TradePals deducts the ${pct}% referral fee automatically when the customer pays.`,
        ];

  const html = shell(`
    <h1 style="font-size:24px;font-weight:700;color:${C.ink};margin:0 0 8px;">A lead's been passed to you</h1>
    <p style="font-size:16px;color:${C.body};line-height:24px;margin:0 0 20px;">
      <strong>${esc(data.referrerName)}</strong> referred a job to you through TradePals. ${
        surface === "web"
          ? "Sign in to claim it"
          : "Sign up to claim it"
      } — the full customer quote will be waiting in your Jobs list.
    </p>
    ${jobBox(data.customerName, data.jobSummary, data.address, data.lat, data.lng)}
    ${data.note ? `<p style="font-size:14px;color:${C.body};font-style:italic;margin:0 0 24px;">"${esc(data.note)}"</p>` : ""}
    ${ctaButton(surfaceCta(surface, { universalUrl: data.inviteUrl }), "Claim this lead")}
    <div style="margin:32px 0 0;">
      ${fieldLabel("How to claim")}
      <ol style="margin:8px 0 0;padding:0 0 0 20px;font-size:14px;color:${C.body};line-height:22px;">
        ${steps.map((s) => `<li style="margin:0 0 6px;">${s}</li>`).join("")}
      </ol>
    </div>
    ${brandFooter()}
  `);

  return {
    subject: `${data.referrerName} just referred a job to you on TradePals`,
    html,
  };
}

/* ──────────────────── referral: assignment (existing user) ─────────── */

function referralAssignment(
  data: {
    refereeName: string;
    referrerName: string;
    customerName: string;
    jobSummary: string;
    note: string | null;
    address: string;
    lat: number;
    lng: number;
    commissionRate: number;
  },
  surface: EmailSurface,
): RenderedEmail {
  const pct = Math.round(data.commissionRate * 100);
  const openCta =
    surface === "web"
      ? ctaButton(surfaceCta("web", { webPath: "/dashboard/jobs" }), "Open your dashboard")
      : `<p style="font-size:14px;color:${C.body};margin:0 0 24px;">Open the TradePals app to see it in your Jobs list.</p>`;

  const html = shell(`
    <h1 style="font-size:24px;font-weight:700;color:${C.ink};margin:0 0 8px;">${esc(
      data.refereeName,
    )}, you've got a new lead</h1>
    <p style="font-size:16px;color:${C.body};line-height:24px;margin:0 0 20px;">
      <strong>${esc(data.referrerName)}</strong> referred a job to you. It's now in your Jobs list — take a look when you're ready.
    </p>
    ${jobBox(data.customerName, data.jobSummary, data.address, data.lat, data.lng)}
    ${data.note ? `<p style="font-size:14px;color:${C.body};font-style:italic;margin:0 0 24px;">"${esc(data.note)}"</p>` : ""}
    ${openCta}
    <p style="font-size:12px;color:${C.muted};margin:16px 0 0;line-height:18px;">When the customer pays, ${esc(
      data.referrerName,
    )} earns a ${pct}% referral fee and you keep the rest after the standard platform commission.</p>
    ${brandFooter()}
  `);

  return {
    subject: `${data.referrerName} just referred a job to you`,
    html,
  };
}

/* ─────────────────────────── the registry ─────────────────────────── */

const SAMPLE_ADDRESS = "14 Bruntsfield Place, Edinburgh EH10 4HN";
const SAMPLE_LAT = 55.9412;
const SAMPLE_LNG = -3.2065;

export const EMAIL_TEMPLATES: EmailTemplate[] = [
  {
    id: "staff-invite",
    name: "Staff invite",
    description: "Sent when an owner/admin invites a worker to join the account.",
    category: "Team",
    source: "send-staff-invite",
    sample: [
      { label: "Business", value: "Sparks & Sons Electrical" },
      { label: "Inviter", value: "Dave Sparks" },
      { label: "Role", value: "team member" },
      { label: "Invitee", value: "jordan@example.com" },
    ],
    render: (surface) =>
      staffInvite(
        {
          businessName: "Sparks & Sons Electrical",
          inviterName: "Dave Sparks",
          role: "employee",
          to: "jordan@example.com",
        },
        surface,
      ),
  },
  {
    id: "verification-code",
    name: "Verification code",
    description: "6-digit code sent during email sign-up / verification.",
    category: "Auth",
    source: "send-verification-email",
    sample: [{ label: "Code", value: "042 913" }],
    render: (surface) => verificationCode({ code: "042913" }, surface),
  },
  {
    id: "referral-invite",
    name: "Referral — invite",
    description: "Lead passed to someone with no TradePals account yet (magic-link claim).",
    category: "Referrals",
    source: "send-referral (invite path)",
    sample: [
      { label: "Referrer", value: "Dave Sparks" },
      { label: "Customer", value: "Mrs. Aitken" },
      { label: "Job", value: "Consumer unit upgrade + 6 downlights, kitchen" },
      { label: "Referral fee", value: "10%" },
    ],
    render: (surface) =>
      referralInvite(
        {
          referrerName: "Dave Sparks",
          customerName: "Mrs. Aitken",
          jobSummary: "Consumer unit upgrade + 6 downlights in the kitchen. Access via the rear lane.",
          note: "Nice regular customer — she'll want it done before the 20th.",
          address: SAMPLE_ADDRESS,
          lat: SAMPLE_LAT,
          lng: SAMPLE_LNG,
          inviteUrl: `${SITE_URL}/invite/sample-token-abc123`,
          commissionRate: 0.1,
        },
        surface,
      ),
  },
  {
    id: "referral-assignment",
    name: "Referral — assignment",
    description: "Lead reassigned to an existing TradePals electrician.",
    category: "Referrals",
    source: "send-referral (match path)",
    sample: [
      { label: "Referee", value: "Priya" },
      { label: "Referrer", value: "Dave Sparks" },
      { label: "Customer", value: "Mrs. Aitken" },
      { label: "Referral fee", value: "10%" },
    ],
    render: (surface) =>
      referralAssignment(
        {
          refereeName: "Priya",
          referrerName: "Dave Sparks",
          customerName: "Mrs. Aitken",
          jobSummary: "Consumer unit upgrade + 6 downlights in the kitchen. Access via the rear lane.",
          note: null,
          address: SAMPLE_ADDRESS,
          lat: SAMPLE_LAT,
          lng: SAMPLE_LNG,
          commissionRate: 0.1,
        },
        surface,
      ),
  },
];

export function getTemplate(id: string): EmailTemplate | undefined {
  return EMAIL_TEMPLATES.find((t) => t.id === id);
}

/* ───────────────── inventory: emails not yet previewable ──────────────── */

/**
 * Emails the system sends whose canonical HTML still lives ONLY in the mobile
 * repo's edge functions and hasn't been ported into this shared web module, so
 * they can't be rendered here yet. Listed so the harness accounts for EVERY
 * email (the WEB-282 epic goal — "every email accounted for"), not just the
 * previewable ones. Each becomes a real `EmailTemplate` above the moment its
 * builder is extracted into `./shared.ts` — the registry then previews it
 * automatically. Keep this list in sync as those tickets land.
 */
export interface PendingTemplate {
  name: string;
  description: string;
  category: string;
  /** The deployed edge fn (or webhook) that owns the HTML today. */
  source: string;
  /** The Linear ticket extracting it into the shared builder. */
  owner: string;
}

export const PENDING_TEMPLATES: PendingTemplate[] = [
  {
    name: "Invoice",
    description: "Sends the customer their invoice (PDF + hosted pay link).",
    category: "Money",
    source: "send-invoice edge fn",
    owner: "not surface-aware yet — port to shared builder",
  },
  {
    name: "Quote",
    description: "Sends the customer their quote to review/accept.",
    category: "Money",
    source: "send-quote edge fn",
    owner: "WEB-346 (backfill into git)",
  },
  {
    name: "Payment receipt",
    description: "Confirms a successful payment to the customer.",
    category: "Money",
    source: "stripe-webhook (checkout.session.completed)",
    owner: "WEB-286 (do not touch settlement)",
  },
  {
    name: "Certificate",
    description: "Delivers a completed certificate to the customer.",
    category: "Documents",
    source: "send-certificate edge fn (new)",
    owner: "WEB-355 (not deployed yet)",
  },
  {
    name: "Password reset",
    description: "Reset link for the web sign-in flow.",
    category: "Auth",
    source: "send-password-reset edge fn",
    owner: "WEB-346 / WEB-342 (owner-per-surface TBD)",
  },
  {
    name: "Feedback",
    description: "Internal — routes in-app feedback to the team.",
    category: "Internal",
    source: "send-feedback edge fn",
    owner: "WEB-346 (backfill into git)",
  },
];
