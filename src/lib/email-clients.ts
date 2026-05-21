// SPT-305 — present a picker for which email app to use, then dispatch
// the invoice through that app.
//
// Apple Mail uses the existing MailComposer path (PDF attached + tracked
// 'sent' status). Third-party apps (Gmail, Outlook) use URL schemes —
// those don't support attachments, but the Stripe payment link is in
// the body so the customer still has a click-to-pay path.
//
// Detection requires LSApplicationQueriesSchemes whitelisting in
// Info.plist (see app.json -> ios.infoPlist). Without that entry,
// Linking.canOpenURL returns false on iOS 9+ regardless of whether
// the app is actually installed.

import { ActionSheetIOS, Linking, Platform } from 'react-native';
import { sendInvoiceViaEmail, type InvoiceDispatchResult } from './invoice-pdf';

type EmailClient = {
  id: 'gmail' | 'outlook';
  label: string;
  buildComposeUrl: (to: string, subject: string, body: string) => string;
};

const THIRD_PARTY_CLIENTS: EmailClient[] = [
  {
    id: 'gmail',
    label: 'Gmail',
    buildComposeUrl: (to, subject, body) =>
      `googlegmail://co?to=${encodeURIComponent(to)}&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
  },
  {
    id: 'outlook',
    label: 'Outlook',
    buildComposeUrl: (to, subject, body) =>
      `ms-outlook://compose?to=${encodeURIComponent(to)}&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
  },
];

function formatGBP(n: number): string {
  return '£' + n.toFixed(2);
}

function buildPlainBody(opts: {
  customerName: string;
  electricianName: string;
  electricianPhone?: string;
  jobSummary: string;
  totalAmount: number;
  paymentUrl?: string;
}): string {
  const payLine = opts.paymentUrl
    ? `Pay securely online: ${opts.paymentUrl}`
    : `Please see the invoice details below.`;
  return `Hi ${opts.customerName},

Please find your invoice for the following work:

${opts.jobSummary}

Total due: ${formatGBP(opts.totalAmount)}

${payLine}

If you have any questions, please get in touch${opts.electricianPhone ? ` on ${opts.electricianPhone}` : ''}.

Kind regards,
${opts.electricianName}`;
}

type DispatchParams = Parameters<typeof sendInvoiceViaEmail>[0];

/**
 * Present an ActionSheet for the email client (Apple Mail / Gmail /
 * Outlook), then route the invoice to the chosen client.
 *
 * The picker shows ALL three options unconditionally on iOS — detection
 * via canOpenURL is unreliable in Expo Go (LSApplicationQueriesSchemes
 * is baked into the native Info.plist, so JS-bundle whitelist changes
 * don't take effect until the next native rebuild). If the user picks
 * an app that isn't installed, openURL throws and we return 'failed'
 * with the standard "Couldn't open your mail app" alert from the caller.
 */
export async function presentEmailClientPickerAndSend(
  params: DispatchParams,
): Promise<InvoiceDispatchResult> {
  if (Platform.OS !== 'ios') {
    return sendInvoiceViaEmail(params);
  }

  // Always offer the same three platforms; the user picks, we route.
  const options = ['Apple Mail', ...THIRD_PARTY_CLIENTS.map((c) => c.label), 'Cancel'];
  const cancelIdx = options.length - 1;

  return new Promise((resolve) => {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: 'Send invoice via',
        message: params.recipientEmail,
        options,
        cancelButtonIndex: cancelIdx,
      },
      async (idx) => {
        if (idx == null || idx === cancelIdx) {
          resolve('cancelled');
          return;
        }
        if (idx === 0) {
          resolve(await sendInvoiceViaEmail(params));
          return;
        }
        const client = THIRD_PARTY_CLIENTS[idx - 1];
        const subject = `Invoice from ${params.electricianName} — ${formatGBP(params.totalAmount)}`;
        const body = buildPlainBody({
          customerName: params.customerName,
          electricianName: params.electricianName,
          electricianPhone: params.electricianPhone,
          jobSummary: params.jobSummary,
          totalAmount: params.totalAmount,
          paymentUrl: params.paymentUrl,
        });
        const url = client.buildComposeUrl(params.recipientEmail, subject, body);
        try {
          await Linking.openURL(url);
          // URL-scheme compose returns control immediately; we can't
          // observe whether the user actually hit Send. Treat as
          // 'cancelled' so the caller doesn't prematurely flip the
          // job to invoiced (matches the mailto fallback semantics).
          resolve('cancelled');
        } catch {
          resolve('failed');
        }
      },
    );
  });
}
