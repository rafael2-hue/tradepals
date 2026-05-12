import { Alert, Platform, Linking } from 'react-native';

// Dynamic imports — may not be available in every Expo environment
let Print: any = null;
let Sharing: any = null;
let MailComposer: any = null;
try {
  Print = require('expo-print');
} catch {
  console.log('[Invoice-PDF] expo-print not available');
}
try {
  Sharing = require('expo-sharing');
} catch {
  console.log('[Invoice-PDF] expo-sharing not available');
}
try {
  MailComposer = require('expo-mail-composer');
} catch {
  console.log('[Invoice-PDF] expo-mail-composer not available');
}

// ── Helpers ──────────────────────────────────────────────────────────

function esc(str: string | undefined | null): string {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatCurrency(amount: number): string {
  return `\u00A3${amount.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

// ── HTML Templates ───────────────────────────────────────────────────
// Design system:
//   Background:  #FFFFFF (white)
//   Text:        #0D0D0D (onyx) / #444 secondary / #888 tertiary
//   Accent:      #0D0D0D (onyx borders/headings)
//   Payment:     #007AFF (iOS system blue) — used ONLY for pay buttons/links
// Layout: tables only (no flexbox) — iOS print-to-PDF renders tables reliably.

function buildInvoiceHtml(params: {
  electricianName: string;
  electricianPhone?: string;
  electricianEmail?: string;
  customerName: string;
  customerAddress?: string;
  jobSummary: string;
  lineItems: { description: string; estimated_cost: number }[];
  materials?: { name: string; quantity: number; estimated_cost: number }[];
  totalAmount: number;
  invoiceDate: string;
  jobId: string;
  notes?: string;
  paymentUrl?: string;
  // SPT-117 — optional electrician signature, captured pre-send. Data URL
  // (PNG with transparent background). Embedded in a Signed By block at
  // the foot of the invoice.
  signatureDataUrl?: string;
  // SPT-217 — optional company logo. Public URL from Supabase Storage
  // (electricians.logo_url). When present, renders above the business
  // name in the invoice header. Falls back to text-only when missing.
  companyLogoUrl?: string;
  // SPT-217 / SPT-232 — branding overrides. All optional; sensible
  // defaults applied below so old callers that don't pass them still
  // get the iOS-blue / onyx baseline.
  //   brandColor       — Pay button background (default #007AFF).
  //   secondaryColor   — header divider + Total Due rule + job-summary
  //                       left bar (default #0D0D0D).
  //   buttonText       — overrides "Pay {amount}" button label.
  brandColor?: string;
  secondaryColor?: string;
  buttonText?: string;
}): string {
  const {
    electricianName,
    electricianPhone,
    electricianEmail,
    customerName,
    customerAddress,
    jobSummary,
    lineItems,
    materials,
    totalAmount,
    invoiceDate,
    jobId,
    notes,
    paymentUrl,
    signatureDataUrl,
    companyLogoUrl,
  } = params;
  // Defaults applied here so the rest of the template can interpolate
  // the values directly without `||` fallbacks scattered through.
  const brandColor = params.brandColor || '#007AFF';
  const secondaryColor = params.secondaryColor || '#0D0D0D';
  const buttonText = (params.buttonText || '').trim();

  const invoiceNumber = `INV-${jobId.slice(0, 8).toUpperCase()}`;
  const formattedDate = formatDate(invoiceDate);

  const labourSubtotal = lineItems.reduce((sum, li) => sum + (li.estimated_cost || 0), 0);
  const materialsSubtotal = (materials || []).reduce(
    (sum, m) => sum + (m.estimated_cost || 0) * (m.quantity || 0),
    0,
  );

  const lineItemsHtml = lineItems
    .map(
      (item, idx) => `
      <tr>
        <td style="padding: 12px 16px; border-bottom: 1px solid #F0F0F0; color: #0D0D0D; font-size: 14px;">${idx + 1}</td>
        <td style="padding: 12px 16px; border-bottom: 1px solid #F0F0F0; color: #0D0D0D; font-size: 14px;">${esc(item.description)}</td>
        <td style="padding: 12px 16px; border-bottom: 1px solid #F0F0F0; color: #0D0D0D; font-size: 14px; text-align: right; white-space: nowrap;">${formatCurrency(item.estimated_cost)}</td>
      </tr>`,
    )
    .join('');

  const materialsHtml = materials && materials.length > 0
    ? `
    <p style="font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 1px; color: #888; margin: 24px 0 12px 0;">Materials</p>
    <table class="items-table">
      <thead>
        <tr>
          <th style="width: 40px;">#</th>
          <th>Item</th>
          <th style="width: 60px;">Qty</th>
          <th style="width: 120px;">Cost</th>
        </tr>
      </thead>
      <tbody>
        ${materials.map((m, i) => `
          <tr>
            <td style="padding: 12px 16px; border-bottom: 1px solid #F0F0F0; color: #0D0D0D; font-size: 14px;">${i + 1}</td>
            <td style="padding: 12px 16px; border-bottom: 1px solid #F0F0F0; color: #0D0D0D; font-size: 14px;">${esc(m.name)}</td>
            <td style="padding: 12px 16px; border-bottom: 1px solid #F0F0F0; color: #0D0D0D; font-size: 14px;">${m.quantity}</td>
            <td style="padding: 12px 16px; border-bottom: 1px solid #F0F0F0; color: #0D0D0D; font-size: 14px; text-align: right;">${formatCurrency(m.estimated_cost * m.quantity)}</td>
          </tr>`).join('')}
      </tbody>
    </table>`
    : '';

  const notesHtml = notes && notes.trim()
    ? `
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom: 24px;">
      <tr>
        <td style="background: #F5F5F5; border-radius: 8px; padding: 16px 20px;">
          <p style="font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 1px; color: #888; margin-bottom: 6px;">Notes</p>
          <p style="font-size: 14px; color: #444; line-height: 1.6;">${esc(notes)}</p>
        </td>
      </tr>
    </table>`
    : '';

  const contactLines = [
    electricianPhone ? `<p style="font-size: 13px; color: #666; margin-top: 8px;">${esc(electricianPhone)}</p>` : '',
    electricianEmail ? `<p style="font-size: 13px; color: #666;">${esc(electricianEmail)}</p>` : '',
  ].join('');

  const payButtonLabel = buttonText || `Pay ${formatCurrency(totalAmount)}`;
  const paymentSectionHtml = paymentUrl
    ? `
    <!-- Payment Section -->
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom: 32px;">
      <tr>
        <td style="padding: 28px 24px; text-align: center;">
          <p style="font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 1.5px; color: #0D0D0D; margin-bottom: 8px;">Pay Online</p>
          <p style="font-size: 14px; color: #444; margin-bottom: 18px;">Pay securely by card, Apple Pay or Google Pay.</p>
          <a href="${esc(paymentUrl)}" style="display: inline-block; background: ${esc(brandColor)}; color: #FFFFFF; text-decoration: none; font-size: 16px; font-weight: 600; padding: 14px 36px; border-radius: 8px; letter-spacing: 0.3px;">${esc(payButtonLabel)}</a>
          <p style="margin-top: 16px; font-size: 11px; color: #888;">If the button doesn't work, copy and paste:</p>
          <p style="font-size: 11px; word-break: break-all; margin-top: 4px;"><a href="${esc(paymentUrl)}" style="color: #888; text-decoration: underline;">${esc(paymentUrl)}</a></p>
        </td>
      </tr>
    </table>
    `
    : '';

  return `<!DOCTYPE html>
<html lang="en" dir="ltr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Invoice ${esc(invoiceNumber)}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body { direction: ltr; unicode-bidi: embed; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      background: #FFFFFF;
      color: #0D0D0D;
      line-height: 1.5;
      padding: 40px;
    }
    .container { max-width: 700px; margin: 0 auto; }

    .items-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 24px;
    }
    .items-table thead th {
      padding: 10px 16px;
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 1px;
      color: #888;
      text-align: left;
      border-bottom: 2px solid #0D0D0D;
    }
    .items-table thead th:last-child {
      text-align: right;
    }
  </style>
</head>
<body>
  <div class="container">
    <!-- Header (table layout for reliable print rendering) -->
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom: 40px; padding-bottom: 24px; border-bottom: 2px solid ${esc(secondaryColor)};">
      <tr>
        <td style="vertical-align: top;">
          ${companyLogoUrl
            ? `<img src="${esc(companyLogoUrl)}" alt="${esc(electricianName)}" style="max-height: 56px; max-width: 200px; object-fit: contain; display: block; margin-bottom: 12px;" />`
            : ''}
          <h1 style="font-size: 28px; font-weight: 700; color: #0D0D0D; letter-spacing: -0.5px;">${esc(electricianName)}</h1>
          <p style="font-size: 13px; color: #888; margin-top: 4px;">Electrical Services</p>
          ${contactLines}
        </td>
        <td style="vertical-align: top; text-align: right;">
          <h2 style="font-size: 24px; font-weight: 700; color: #0D0D0D; text-transform: uppercase; letter-spacing: 2px;">Invoice</h2>
          <p style="font-size: 14px; color: #666; margin-top: 4px;">${esc(invoiceNumber)}</p>
        </td>
      </tr>
    </table>

    <!-- Info grid (table) -->
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom: 32px;">
      <tr>
        <td style="vertical-align: top;">
          <p style="font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 1px; color: #888; margin-bottom: 6px;">Bill To</p>
          <p style="font-weight: 600; font-size: 16px; color: #0D0D0D;">${esc(customerName)}</p>
          ${customerAddress ? `<p style="font-size: 14px; color: #444; margin-top: 2px;">${esc(customerAddress)}</p>` : ''}
        </td>
        <td style="vertical-align: top; text-align: right;">
          <p style="font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 1px; color: #888; margin-bottom: 6px;">Invoice Date</p>
          <p style="font-size: 14px; color: #0D0D0D;">${esc(formattedDate)}</p>
        </td>
      </tr>
    </table>

    <!-- Job Summary -->
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom: 32px;">
      <tr>
        <td style="background: #F5F5F5; border-left: 3px solid ${esc(secondaryColor)}; padding: 16px 20px;">
          <p style="font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 1px; color: #0D0D0D; margin-bottom: 6px;">Job Description</p>
          <p style="font-size: 14px; color: #444;">${esc(jobSummary)}</p>
        </td>
      </tr>
    </table>

    <!-- Labour -->
    ${materials && materials.length > 0 ? `<p style="font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 1px; color: #888; margin-bottom: 12px;">Labour</p>` : ''}
    <table class="items-table">
      <thead>
        <tr>
          <th style="width: 40px;">#</th>
          <th>Description</th>
          <th style="width: 120px;">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${lineItemsHtml}
      </tbody>
    </table>

    ${materialsHtml}

    <!-- Totals (table) -->
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom: 32px;">
      <tr>
        <td align="right">
          <table cellpadding="0" cellspacing="0" style="width: 280px;">
            ${materials && materials.length > 0 ? `
            <tr>
              <td style="padding: 8px 0; font-size: 14px; color: #444;">Labour</td>
              <td style="padding: 8px 0; font-size: 14px; color: #444; text-align: right;">${formatCurrency(labourSubtotal)}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; font-size: 14px; color: #444;">Materials</td>
              <td style="padding: 8px 0; font-size: 14px; color: #444; text-align: right;">${formatCurrency(materialsSubtotal)}</td>
            </tr>` : `
            <tr>
              <td style="padding: 8px 0; font-size: 14px; color: #444;">Subtotal</td>
              <td style="padding: 8px 0; font-size: 14px; color: #444; text-align: right;">${formatCurrency(totalAmount)}</td>
            </tr>`}
            <tr>
              <td style="border-top: 2px solid ${esc(secondaryColor)}; padding-top: 12px; font-size: 18px; font-weight: 700; color: #0D0D0D;">Total Due</td>
              <td style="border-top: 2px solid ${esc(secondaryColor)}; padding-top: 12px; font-size: 18px; font-weight: 700; color: #0D0D0D; text-align: right;">${formatCurrency(totalAmount)}</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>

    ${notesHtml}

    ${paymentSectionHtml}

    ${signatureDataUrl ? `
    <!-- Signed By (SPT-117) -->
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom: 32px;">
      <tr>
        <td style="vertical-align: bottom;">
          <p style="font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 1px; color: #888; margin-bottom: 8px;">Signed By</p>
          <img src="${signatureDataUrl}" alt="Signature" style="max-height: 80px; max-width: 280px; display: block;" />
          <div style="border-bottom: 1px solid #0D0D0D; width: 280px; margin-top: 4px;"></div>
          <p style="font-size: 13px; color: #444; margin-top: 6px;">${esc(electricianName)}</p>
          <p style="font-size: 11px; color: #888;">${esc(formattedDate)}</p>
        </td>
      </tr>
    </table>
    ` : ''}

    <!-- Footer -->
    <table width="100%" cellpadding="0" cellspacing="0" style="border-top: 1px solid #E5E5E5; padding-top: 24px;">
      <tr>
        <td style="text-align: center;">
          <p style="font-size: 12px; color: #888;">Thank you for your business.</p>
          <p style="margin-top: 8px; font-size: 11px; color: #AAA;">Generated with <span style="color: #0D0D0D; font-weight: 600;">TradePals</span></p>
        </td>
      </tr>
    </table>
  </div>
</body>
</html>`;
}

/**
 * Build the HTML body for an invoice email — includes a prominent blue
 * payment button plus a fallback plain URL. Designed to render cleanly in
 * Apple Mail, Gmail, and Outlook. Uses inline styles + tables.
 */
function buildInvoiceEmailHtml(params: {
  electricianName: string;
  electricianPhone?: string;
  customerName: string;
  jobSummary: string;
  totalAmount: number;
  paymentUrl?: string;
  // SPT-217 / SPT-232 — branding overrides for the email Pay button.
  brandColor?: string;
  buttonText?: string;
}): string {
  const { electricianName, electricianPhone, customerName, jobSummary, totalAmount, paymentUrl } = params;
  const brandColor = params.brandColor || '#007AFF';
  const buttonText = (params.buttonText || '').trim();
  const payButtonLabel = buttonText || `Pay ${formatCurrency(totalAmount)}`;

  const paymentBlockHtml = paymentUrl
    ? `
          <tr>
            <td align="center" style="padding: 24px 0;">
              <table cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="center" style="border-radius: 8px; background: ${esc(brandColor)};">
                    <a href="${esc(paymentUrl)}" target="_blank" style="display: inline-block; padding: 14px 36px; font-size: 16px; font-weight: 600; color: #FFFFFF; text-decoration: none; border-radius: 8px; letter-spacing: 0.3px;">${esc(payButtonLabel)}</a>
                  </td>
                </tr>
              </table>
              <p style="font-size: 12px; color: #888; margin: 14px 0 4px 0;">You'll also find this payment link inside the attached invoice PDF.</p>
              <p style="font-size: 11px; color: #888; margin: 6px 0 0 0;">Button not working? Copy this link:</p>
              <p style="font-size: 11px; margin: 2px 0 0 0; word-break: break-all;"><a href="${esc(paymentUrl)}" style="color: #888; text-decoration: underline;">${esc(paymentUrl)}</a></p>
            </td>
          </tr>`
    : `
          <tr>
            <td style="padding: 8px 0 16px 0;">
              <p style="font-size: 13px; color: #666; margin: 0;">Please see the attached invoice PDF for full details.</p>
            </td>
          </tr>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Invoice from ${esc(electricianName)}</title>
</head>
<body style="margin: 0; padding: 0; background: #FFFFFF; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #0D0D0D; line-height: 1.5;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background: #FFFFFF;">
    <tr>
      <td align="center" style="padding: 24px 16px;">
        <table width="560" cellpadding="0" cellspacing="0" border="0" style="max-width: 560px; width: 100%;">
          <tr>
            <td style="padding: 8px 0 24px 0;">
              <p style="font-size: 16px; color: #0D0D0D; margin: 0 0 16px 0;">Hi ${esc(customerName)},</p>
              <p style="font-size: 15px; color: #444; margin: 0 0 12px 0;">Please find attached your invoice for the following work:</p>
              <p style="font-size: 15px; color: #0D0D0D; margin: 0 0 18px 0; background: #F5F5F5; border-left: 3px solid #0D0D0D; padding: 12px 16px;">${esc(jobSummary)}</p>
              <p style="font-size: 15px; color: #0D0D0D; margin: 0 0 4px 0;">Total due: <strong style="font-size: 18px;">${formatCurrency(totalAmount)}</strong></p>
            </td>
          </tr>
          ${paymentBlockHtml}
          <tr>
            <td style="padding: 16px 0 0 0; border-top: 1px solid #E5E5E5;">
              <p style="font-size: 14px; color: #444; margin: 0 0 6px 0;">If you have any questions, please don't hesitate to get in touch${electricianPhone ? ` on ${esc(electricianPhone)}` : ''}.</p>
              <p style="font-size: 14px; color: #0D0D0D; margin: 12px 0 2px 0;">Kind regards,</p>
              <p style="font-size: 14px; font-weight: 600; color: #0D0D0D; margin: 0;">${esc(electricianName)}</p>
            </td>
          </tr>
          <tr>
            <td style="padding: 24px 0 0 0; text-align: center;">
              <p style="font-size: 11px; color: #AAA; margin: 0;">Sent via <span style="color: #0D0D0D; font-weight: 600;">TradePals</span></p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * Build the HTML body for a quote email — same visual style as the invoice
 * email but without a payment button (quotes aren't paid until accepted).
 */
function buildQuoteEmailHtml(params: {
  electricianName: string;
  electricianPhone?: string;
  customerName: string;
  jobSummary: string;
  totalAmount: number;
  validDays?: number;
}): string {
  const { electricianName, electricianPhone, customerName, jobSummary, totalAmount, validDays = 30 } = params;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Quote from ${esc(electricianName)}</title>
</head>
<body style="margin: 0; padding: 0; background: #FFFFFF; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #0D0D0D; line-height: 1.5;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background: #FFFFFF;">
    <tr>
      <td align="center" style="padding: 24px 16px;">
        <table width="560" cellpadding="0" cellspacing="0" border="0" style="max-width: 560px; width: 100%;">
          <tr>
            <td style="padding: 8px 0 24px 0;">
              <p style="font-size: 16px; color: #0D0D0D; margin: 0 0 16px 0;">Hi ${esc(customerName)},</p>
              <p style="font-size: 15px; color: #444; margin: 0 0 12px 0;">Thank you for your enquiry. Please find attached your quote for the following work:</p>
              <p style="font-size: 15px; color: #0D0D0D; margin: 0 0 18px 0; background: #F5F5F5; border-left: 3px solid #0D0D0D; padding: 12px 16px;">${esc(jobSummary)}</p>
              <p style="font-size: 15px; color: #0D0D0D; margin: 0 0 4px 0;">Total: <strong style="font-size: 18px;">${formatCurrency(totalAmount)}</strong></p>
              <p style="font-size: 13px; color: #888; margin: 6px 0 0 0;">Quote valid for ${validDays} days.</p>
            </td>
          </tr>
          <tr>
            <td style="padding: 16px 0 0 0; border-top: 1px solid #E5E5E5;">
              <p style="font-size: 14px; color: #444; margin: 0 0 6px 0;">If you'd like to go ahead, just reply to this email or give me a call${electricianPhone ? ` on ${esc(electricianPhone)}` : ''}.</p>
              <p style="font-size: 14px; color: #0D0D0D; margin: 12px 0 2px 0;">Kind regards,</p>
              <p style="font-size: 14px; font-weight: 600; color: #0D0D0D; margin: 0;">${esc(electricianName)}</p>
            </td>
          </tr>
          <tr>
            <td style="padding: 24px 0 0 0; text-align: center;">
              <p style="font-size: 11px; color: #AAA; margin: 0;">Sent via <span style="color: #0D0D0D; font-weight: 600;">TradePals</span></p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

// ── Public API ────────────────────────────────────────────────────────

export async function generateInvoicePdf(params: {
  electricianName: string;
  electricianPhone?: string;
  electricianEmail?: string;
  customerName: string;
  customerAddress?: string;
  jobSummary: string;
  lineItems: { description: string; estimated_cost: number }[];
  materials?: { name: string; quantity: number; estimated_cost: number }[];
  totalAmount: number;
  invoiceDate: string;
  jobId: string;
  notes?: string;
  paymentUrl?: string;
  // SPT-117 — passed through to the HTML builder. Optional.
  signatureDataUrl?: string;
  // SPT-217 — optional electrician logo (public URL from Supabase Storage).
  companyLogoUrl?: string;
  // SPT-217 / SPT-232 — branding overrides forwarded to buildInvoiceHtml.
  brandColor?: string;
  secondaryColor?: string;
  buttonText?: string;
}): Promise<void> {
  if (!Print) {
    Alert.alert('Unavailable', 'PDF generation is not available on this device.');
    return;
  }

  try {
    const html = buildInvoiceHtml(params);

    const { uri } = await Print.printToFileAsync({
      html,
      base64: false,
    });

    if (Sharing && (await Sharing.isAvailableAsync())) {
      await Sharing.shareAsync(uri, {
        mimeType: 'application/pdf',
        dialogTitle: `Invoice — ${params.customerName}`,
        UTI: 'com.adobe.pdf',
      });
    } else {
      Alert.alert('PDF Saved', `Invoice saved to:\n${uri}`);
    }
  } catch (err: any) {
    console.error('[Invoice-PDF] Error generating PDF:', err);
    Alert.alert('PDF Error', err.message || 'Failed to generate invoice PDF.');
  }
}

/**
 * SPT-234 — return the invoice HTML directly so callers can render it in
 * an in-app WebView (Review mode in OfficialQuoteScreen) instead of going
 * through the native print sheet. Same HTML the email + PDF use, so what
 * the electrician previews is byte-for-byte what the customer receives.
 */
export function buildInvoicePreviewHtml(params: {
  electricianName: string;
  electricianPhone?: string;
  electricianEmail?: string;
  customerName: string;
  customerAddress?: string;
  jobSummary: string;
  lineItems: { description: string; estimated_cost: number }[];
  materials?: { name: string; quantity: number; estimated_cost: number }[];
  totalAmount: number;
  invoiceDate: string;
  jobId: string;
  notes?: string;
  paymentUrl?: string;
  signatureDataUrl?: string;
  companyLogoUrl?: string;
  brandColor?: string;
  secondaryColor?: string;
  buttonText?: string;
}): string {
  return buildInvoiceHtml(params);
}

/**
 * Show a native print preview of the invoice PDF (iOS renders this as a full
 * PDF preview). Used by OfficialQuoteScreen / InvoiceBuilder to let the
 * electrician see what the customer will receive before sending.
 */
export async function previewInvoicePdf(params: {
  electricianName: string;
  electricianPhone?: string;
  electricianEmail?: string;
  customerName: string;
  customerAddress?: string;
  jobSummary: string;
  lineItems: { description: string; estimated_cost: number }[];
  materials?: { name: string; quantity: number; estimated_cost: number }[];
  totalAmount: number;
  invoiceDate: string;
  jobId: string;
  notes?: string;
  paymentUrl?: string;
  signatureDataUrl?: string; // SPT-117
  companyLogoUrl?: string; // SPT-217
  // SPT-217 / SPT-232 — branding overrides forwarded to buildInvoiceHtml.
  brandColor?: string;
  secondaryColor?: string;
  buttonText?: string;
}): Promise<void> {
  if (!Print) {
    Alert.alert('Unavailable', 'PDF preview is not available on this device.');
    return;
  }
  try {
    const html = buildInvoiceHtml(params);
    await Print.printAsync({ html });
  } catch (err: any) {
    // SPT-67 — Backing out of the iOS print sheet rejects with one of
    // several shapes depending on the system's mood: ERR_PRINT_INCOMPLETE,
    // "Printing did not complete", "User did not allow printing", or
    // an empty message. None of those are real errors.
    const msg = (err?.message ?? '').toLowerCase();
    const code = err?.code ?? '';
    const isUserDismiss =
      code === 'ERR_PRINT_INCOMPLETE' ||
      msg.includes('cancel') ||
      msg.includes('did not complete') ||
      msg.includes('did not allow') ||
      msg === '';
    if (isUserDismiss) return;
    console.error('[Invoice-Preview] Error:', err);
    Alert.alert('Preview Error', err.message || 'Failed to preview invoice.');
  }
}

/**
 * Open native email app with the invoice PDF attached and (optionally) a
 * payment link. If paymentUrl is omitted or empty, the email/PDF will be
 * sent without an online pay button — the customer can pay by other means.
 */
// SPT-76 — result of triggering the native compose sheet.
//   'sent'      — user actually tapped Send and the composer confirmed it
//   'cancelled' — user dismissed / saved draft / the fallback mailto path
//                 (which we can't observe after openURL)
//   'failed'    — composer errored before we could present it
//
// The caller uses this to decide whether to flip the job to `invoiced`.
// The mailto fallback resolves as 'cancelled' because after Linking.openURL
// we can't tell if the user actually sent the draft.
export type InvoiceDispatchResult = 'sent' | 'cancelled' | 'failed';

export async function sendInvoiceViaEmail(params: {
  recipientEmail: string;
  electricianName: string;
  electricianPhone?: string;
  electricianEmail?: string;
  customerName: string;
  customerAddress?: string;
  jobSummary: string;
  lineItems: { description: string; estimated_cost: number }[];
  materials?: { name: string; quantity: number; estimated_cost: number }[];
  totalAmount: number;
  jobId: string;
  notes?: string;
  paymentUrl?: string;
  signatureDataUrl?: string; // SPT-117
  companyLogoUrl?: string; // SPT-217
  // SPT-217 / SPT-232 — branding overrides forwarded to buildInvoiceHtml + Email.
  brandColor?: string;
  secondaryColor?: string;
  buttonText?: string;
}): Promise<InvoiceDispatchResult> {
  // Generate invoice PDF — includes payment section with the blue "Pay" button
  const pdfUri = await (async () => {
    if (!Print) return null;
    try {
      const html = buildInvoiceHtml({
        electricianName: params.electricianName,
        electricianPhone: params.electricianPhone,
        electricianEmail: params.electricianEmail,
        customerName: params.customerName,
        customerAddress: params.customerAddress,
        jobSummary: params.jobSummary,
        lineItems: params.lineItems,
        materials: params.materials,
        totalAmount: params.totalAmount,
        invoiceDate: new Date().toISOString(),
        jobId: params.jobId,
        notes: params.notes,
        paymentUrl: params.paymentUrl,
        signatureDataUrl: params.signatureDataUrl,
        companyLogoUrl: params.companyLogoUrl,
        brandColor: params.brandColor,
        secondaryColor: params.secondaryColor,
        buttonText: params.buttonText,
      });
      const { uri } = await Print.printToFileAsync({ html, base64: false });
      return uri;
    } catch { return null; }
  })();

  const subject = `Invoice from ${params.electricianName} — ${formatCurrency(params.totalAmount)}`;

  // HTML email body — clean white/onyx layout with a prominent pay
  // button (now in the electrician's brandColor + with their custom
  // label when set, per SPT-217 / SPT-232).
  const htmlBody = buildInvoiceEmailHtml({
    electricianName: params.electricianName,
    electricianPhone: params.electricianPhone,
    customerName: params.customerName,
    jobSummary: params.jobSummary,
    totalAmount: params.totalAmount,
    paymentUrl: params.paymentUrl,
    brandColor: params.brandColor,
    buttonText: params.buttonText,
  });

  // Plain text fallback — used only by the mailto fallback path below
  const payLine = params.paymentUrl
    ? `Pay securely online: ${params.paymentUrl}\n\nYou'll also find this payment link inside the attached invoice PDF.`
    : `Please see the attached invoice PDF for full details.`;
  const plainBody = `Hi ${params.customerName},

Please find attached your invoice for the following work:

${params.jobSummary}

Total due: ${formatCurrency(params.totalAmount)}

${payLine}

If you have any questions, please don't hesitate to get in touch${params.electricianPhone ? ` on ${params.electricianPhone}` : ''}.

Kind regards,
${params.electricianName}`;

  if (MailComposer) {
    try {
      const available = await MailComposer.isAvailableAsync();
      if (available) {
        // SPT-76 — await composer result and map it to our three-state
        // return. Only 'sent' flips the job to invoiced upstream.
        const result = await MailComposer.composeAsync({
          recipients: [params.recipientEmail],
          subject,
          body: htmlBody,
          isHtml: true,
          attachments: pdfUri ? [pdfUri] : [],
        });
        const status = (result as { status?: string })?.status;
        if (status === 'sent') return 'sent';
        return 'cancelled';
      }
    } catch (err: any) {
      console.error('[Invoice-Email] MailComposer error:', err);
      return 'failed';
    }
  }

  // Fallback — mailto (can't send HTML reliably via mailto, use plain text).
  // Linking.openURL hands off to Mail.app and never resolves a send state,
  // so we can't claim 'sent'. Return 'cancelled' so the caller doesn't
  // prematurely mark the invoice as dispatched.
  try {
    const mailtoUrl = `mailto:${encodeURIComponent(params.recipientEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(plainBody)}`;
    await Linking.openURL(mailtoUrl);
    return 'cancelled';
  } catch {
    return 'failed';
  }
}

/**
 * Open native SMS app with a pre-filled invoice message.
 * Includes a payment link if one is provided, otherwise just the amount.
 */
// SPT-76 — SMS returns the same 3-state result. Linking.openURL hands
// off to Messages and never tells us whether Send was tapped, so a
// successful open resolves as 'cancelled' (don't claim it sent).
// Only a throw from openURL counts as 'failed'.
export async function sendInvoiceViaSMS(params: {
  phone: string;
  electricianName: string;
  customerName: string;
  totalAmount: number;
  jobSummary: string;
  paymentUrl?: string;
}): Promise<InvoiceDispatchResult> {
  const payLine = params.paymentUrl
    ? ` Pay online: ${params.paymentUrl}`
    : '';
  const body = `Hi ${params.customerName}, here's your invoice from ${params.electricianName} for ${formatCurrency(params.totalAmount)}.${payLine}`;
  const smsUrl = Platform.OS === 'ios'
    ? `sms:${params.phone}&body=${encodeURIComponent(body)}`
    : `sms:${params.phone}?body=${encodeURIComponent(body)}`;
  try {
    await Linking.openURL(smsUrl);
    return 'cancelled';
  } catch {
    return 'failed';
  }
}

