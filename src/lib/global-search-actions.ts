// SPT-206 universal search — translate a search result into the right
// navigation / action call. Centralised here so every tab root that
// hosts a GlobalSearchBar uses the same routing logic.

import { Alert } from 'react-native';
import type { NavigationProp } from '@react-navigation/native';
import type { Job } from '../types/job';
import type { EICRCertificate } from '../types/eicr';
import type { Referral, PendingInvite } from '../types/referral';
import type { GlobalSearchResult } from './global-search';
import { generateUUID } from './utils';
import { saveJob } from './storage';
import type { Quote } from '../types/quote';

export type ActivateContext = {
  navigation: NavigationProp<any>;
  /** For 'new_invoice' — needed to create a draft job. */
  userId?: string;
};

export async function activateSearchResult(
  result: GlobalSearchResult,
  ctx: ActivateContext,
): Promise<void> {
  const nav = ctx.navigation as any;
  switch (result.kind) {
    case 'job': {
      const job = result.payload as Job;
      nav.navigate('Jobs', { screen: 'JobDetail', params: { job } });
      return;
    }
    case 'certificate': {
      const cert = result.payload as EICRCertificate;
      nav.navigate('Certs', {
        screen: 'EICRReview',
        params: { certificate: cert },
      });
      return;
    }
    case 'referral': {
      const payload = result.payload as Referral | PendingInvite;
      // Mirror the existing in-page alert pattern in
      // ReferralEarningsScreen rather than building a new sheet.
      if ('email' in payload && 'expires_at' in payload) {
        Alert.alert('Invite pending', `Magic-link sent to ${payload.email}.`);
      } else {
        const ref = payload as Referral;
        Alert.alert(
          'Referral',
          `Status: ${ref.status}` +
            (ref.payout_amount != null ? `\nPayout: £${ref.payout_amount.toFixed(2)}` : ''),
        );
      }
      return;
    }
    case 'action': {
      const id = result.payload as string;
      switch (id) {
        case 'new_invoice': {
          if (!ctx.userId) {
            Alert.alert('Sign in required', 'Sign in to create an invoice.');
            return;
          }
          const blank: Quote = {
            customer_name: '',
            job_summary: '',
            line_items: [],
            total_estimate_low: 0,
            total_estimate_high: 0,
            notes: '',
            urgency: '',
            timestamp: new Date().toISOString(),
          };
          const job: Job = {
            id: generateUUID(),
            conversation: [],
            quote: blank,
            equipment: [],
            paymentStatus: 'unpaid',
            createdAt: Date.now(),
            source: 'manual',
            quoteStage: 'final',
            invoiceStatus: 'none',
          };
          const ok = await saveJob(job, ctx.userId);
          if (!ok) {
            Alert.alert('Could not start invoice', 'Please try again.');
            return;
          }
          nav.navigate('Jobs', { screen: 'OfficialQuote', params: { job } });
          return;
        }
        case 'new_certificate':
          // Default to EICR; user can pick from the +/Create menu for
          // EIC / MEIWC if they need a different type.
          nav.navigate('Certs', {
            screen: 'EICRSectionHub',
            params: { certificateType: 'eicr' },
          });
          return;
        case 'live_session':
          nav.navigate('LiveSession');
          return;
        case 'pass_lead':
          nav.navigate('Network');
          return;
        case 'view_earnings':
          nav.navigate('Settings', { screen: 'Earnings' });
          return;
        case 'view_settings':
          nav.navigate('Settings');
          return;
      }
    }
  }
}
