// SPT-206 universal search — one search bar at the top of every tab
// that queries every data source the electrician owns (jobs, certs,
// referrals) plus a curated list of "known actions" (New Invoice,
// New Certificate, View Earnings, etc) so the bar acts as a launcher
// as well as a finder.
//
// The search engine is intentionally dumb (in-memory substring match
// across a few precomputed fields). Anything more sophisticated —
// natural-language intent routing, fuzzy matching, AI-driven actions
// like "open Adam's lead and set email to x@y.com" — is a v2 ask
// that lives on top of this scaffolding.

import { Ionicons } from '@expo/vector-icons';
import type { Job } from '../types/job';
import type { EICRCertificate } from '../types/eicr';
import type { Referral, PendingInvite } from '../types/referral';

export type GlobalSearchResultKind =
  | 'action'
  | 'job'
  | 'certificate'
  | 'referral';

export type GlobalSearchResult = {
  /** Unique key for FlatList rendering. */
  key: string;
  kind: GlobalSearchResultKind;
  title: string;
  subtitle?: string;
  /** Ionicons glyph name. */
  icon: keyof typeof Ionicons.glyphMap;
  /** Searchable haystack (lowercased) — never rendered. */
  haystack: string;
  /** Provider-specific payload the consumer interprets in onActivate. */
  payload?: unknown;
};

/** Static actions surfaced even with an empty query. */
export type ActionDef = {
  id: string;
  title: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  /** Extra search aliases that don't appear in the title (e.g. "EICR"
   *  for "New Certificate"). */
  aliases?: string[];
};

export const GLOBAL_ACTIONS: ActionDef[] = [
  {
    id: 'new_invoice',
    title: 'New Invoice',
    subtitle: 'Bill a customer',
    icon: 'receipt-outline',
    aliases: ['bill', 'charge', 'send invoice', 'create invoice'],
  },
  {
    id: 'new_certificate',
    title: 'New Certificate',
    subtitle: 'EICR, EIC, or MEIWC',
    icon: 'document-text-outline',
    aliases: ['eicr', 'eic', 'meiwc', 'cert', 'inspection'],
  },
  {
    id: 'live_session',
    title: 'Live AI Session',
    subtitle: 'Camera + AI breakdown',
    icon: 'videocam-outline',
    aliases: ['camera', 'voice', 'ai', 'live'],
  },
  {
    id: 'pass_lead',
    title: 'Pass a Lead',
    subtitle: 'Earn 10% when they get paid',
    icon: 'share-social-outline',
    aliases: ['refer', 'network', 'hand off', 'share lead'],
  },
  {
    id: 'view_earnings',
    title: 'View Earnings',
    subtitle: 'Paid jobs, fees, payouts',
    icon: 'cash-outline',
    aliases: ['money', 'income', 'payouts', 'earnings'],
  },
  {
    id: 'view_settings',
    title: 'Settings',
    subtitle: 'Profile, integrations, theme',
    icon: 'settings-outline',
    aliases: ['profile', 'account', 'theme', 'integrations'],
  },
];

function normaliseTokens(s: string | null | undefined): string {
  if (!s) return '';
  return s.toString().toLowerCase();
}

function jobToResult(job: Job): GlobalSearchResult {
  const customer = job.quote.customer_name || 'No name';
  const address = job.quote.customer_address ?? '';
  const summary = job.quote.job_summary ?? '';
  return {
    key: `job:${job.id}`,
    kind: 'job',
    title: customer,
    subtitle: address || summary || 'Job',
    icon: 'briefcase-outline',
    haystack: normaliseTokens([customer, address, summary, job.paymentStatus, job.invoiceStatus].join(' ')),
    payload: job,
  };
}

function certToResult(cert: EICRCertificate): GlobalSearchResult {
  const client = cert.clientName || 'No name';
  const addr = cert.installationAddress || cert.clientAddress || '';
  const type = (cert.certificateType ?? 'eicr').toUpperCase();
  return {
    key: `cert:${cert.id}`,
    kind: 'certificate',
    title: `${type} · ${client}`,
    subtitle: addr || cert.status,
    icon: 'document-text-outline',
    haystack: normaliseTokens([client, addr, type, cert.certificateNumber, cert.status].join(' ')),
    payload: cert,
  };
}

function referralToResult(
  ref: Referral,
  refereeName: string,
  customerName: string,
): GlobalSearchResult {
  return {
    key: `referral:${ref.id}`,
    kind: 'referral',
    title: `${customerName} → ${refereeName}`,
    subtitle: `Referral · ${ref.status}`,
    icon: 'share-social-outline',
    haystack: normaliseTokens([customerName, refereeName, ref.status, 'referral'].join(' ')),
    payload: ref,
  };
}

function inviteToResult(inv: PendingInvite, customerName: string): GlobalSearchResult {
  return {
    key: `invite:${inv.id}`,
    kind: 'referral',
    title: `${customerName} → ${inv.email}`,
    subtitle: 'Invite pending',
    icon: 'mail-outline',
    haystack: normaliseTokens([customerName, inv.email, 'invite', 'pending'].join(' ')),
    payload: inv,
  };
}

function actionToResult(action: ActionDef): GlobalSearchResult {
  return {
    key: `action:${action.id}`,
    kind: 'action',
    title: action.title,
    subtitle: action.subtitle,
    icon: action.icon,
    haystack: normaliseTokens([action.title, action.subtitle, ...(action.aliases ?? [])].join(' ')),
    payload: action.id,
  };
}

export type GlobalSearchSources = {
  jobs: Job[];
  certificates: EICRCertificate[];
  referrals: Array<{ ref: Referral; refereeName: string; customerName: string }>;
  invites: Array<{ invite: PendingInvite; customerName: string }>;
};

/**
 * Run a query against all sources. Empty query returns the curated
 * action list (so the dropdown is useful even before the user types).
 * Otherwise returns matching results across every source, capped per
 * section so the dropdown stays scannable.
 */
export function runGlobalSearch(
  query: string,
  sources: GlobalSearchSources,
): GlobalSearchResult[] {
  const q = query.trim().toLowerCase();
  const actions = GLOBAL_ACTIONS.map(actionToResult);
  const jobResults = sources.jobs.map(jobToResult);
  const certResults = sources.certificates.map(certToResult);
  const referralResults = [
    ...sources.referrals.map(({ ref, refereeName, customerName }) =>
      referralToResult(ref, refereeName, customerName),
    ),
    ...sources.invites.map(({ invite, customerName }) =>
      inviteToResult(invite, customerName),
    ),
  ];

  if (!q) {
    // No query → just show the action launcher.
    return actions;
  }

  const matches = (r: GlobalSearchResult) => r.haystack.includes(q);
  const matched: GlobalSearchResult[] = [
    ...actions.filter(matches),
    ...jobResults.filter(matches).slice(0, 6),
    ...certResults.filter(matches).slice(0, 6),
    ...referralResults.filter(matches).slice(0, 4),
  ];
  return matched;
}
