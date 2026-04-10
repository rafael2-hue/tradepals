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

// ── HTML Template ────────────────────────────────────────────────────

function buildInvoiceHtml(params: {
  electricianName: string;
  customerName: string;
  jobSummary: string;
  lineItems: { description: string; estimated_cost: number }[];
  totalAmount: number;
  invoiceDate: string;
  jobId: string;
}): string {
  const {
    electricianName,
    customerName,
    jobSummary,
    lineItems,
    totalAmount,
    invoiceDate,
    jobId,
  } = params;

  const invoiceNumber = `INV-${jobId.slice(0, 8).toUpperCase()}`;
  const formattedDate = formatDate(invoiceDate);

  const lineItemsHtml = lineItems
    .map(
      (item, idx) => `
      <tr>
        <td style="padding: 12px 16px; border-bottom: 1px solid #F0F0F0; color: #333; font-size: 14px;">${idx + 1}</td>
        <td style="padding: 12px 16px; border-bottom: 1px solid #F0F0F0; color: #333; font-size: 14px;">${esc(item.description)}</td>
        <td style="padding: 12px 16px; border-bottom: 1px solid #F0F0F0; color: #333; font-size: 14px; text-align: right; white-space: nowrap;">${formatCurrency(item.estimated_cost)}</td>
      </tr>`,
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Invoice ${esc(invoiceNumber)}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      background: #FFFFFF;
      color: #333333;
      line-height: 1.5;
      padding: 40px;
    }
    .container { max-width: 700px; margin: 0 auto; }

    /* Header */
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 40px;
      padding-bottom: 24px;
      border-bottom: 3px solid #F96900;
    }
    .brand h1 {
      font-size: 28px;
      font-weight: 700;
      color: #F96900;
      letter-spacing: -0.5px;
    }
    .brand p {
      font-size: 13px;
      color: #888;
      margin-top: 4px;
    }
    .invoice-label {
      text-align: right;
    }
    .invoice-label h2 {
      font-size: 24px;
      font-weight: 700;
      color: #222;
      text-transform: uppercase;
      letter-spacing: 2px;
    }
    .invoice-label .number {
      font-size: 14px;
      color: #666;
      margin-top: 4px;
    }

    /* Info grid */
    .info-grid {
      display: flex;
      justify-content: space-between;
      margin-bottom: 32px;
    }
    .info-block h3 {
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 1px;
      color: #999;
      margin-bottom: 6px;
    }
    .info-block p {
      font-size: 14px;
      color: #333;
      margin-bottom: 2px;
    }
    .info-block .name {
      font-weight: 600;
      font-size: 16px;
      color: #222;
    }

    /* Job summary */
    .job-summary {
      background: #EEF1F5;
      border-left: 4px solid #F96900;
      padding: 16px 20px;
      margin-bottom: 32px;
      border-radius: 0 8px 8px 0;
    }
    .job-summary h3 {
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 1px;
      color: #F96900;
      margin-bottom: 6px;
    }
    .job-summary p {
      font-size: 14px;
      color: #555;
    }

    /* Line items table */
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
      color: #999;
      text-align: left;
      border-bottom: 2px solid #EEEEEE;
    }
    .items-table thead th:last-child {
      text-align: right;
    }

    /* Totals */
    .totals {
      display: flex;
      justify-content: flex-end;
      margin-bottom: 40px;
    }
    .totals-box {
      width: 260px;
    }
    .totals-row {
      display: flex;
      justify-content: space-between;
      padding: 8px 0;
      font-size: 14px;
      color: #555;
    }
    .totals-row.total {
      border-top: 2px solid #F96900;
      margin-top: 8px;
      padding-top: 12px;
      font-size: 18px;
      font-weight: 700;
      color: #222;
    }
    .totals-row.total .amount {
      color: #F96900;
    }

    /* Footer */
    .footer {
      text-align: center;
      padding-top: 24px;
      border-top: 1px solid #EEEEEE;
    }
    .footer p {
      font-size: 12px;
      color: #AAA;
    }
    .footer .powered {
      margin-top: 8px;
      font-size: 11px;
      color: #CCC;
    }
    .footer .powered span {
      color: #F96900;
      font-weight: 600;
    }
  </style>
</head>
<body>
  <div class="container">
    <!-- Header -->
    <div class="header">
      <div class="brand">
        <h1>${esc(electricianName)}</h1>
        <p>Electrical Services</p>
      </div>
      <div class="invoice-label">
        <h2>Invoice</h2>
        <p class="number">${esc(invoiceNumber)}</p>
      </div>
    </div>

    <!-- Info grid -->
    <div class="info-grid">
      <div class="info-block">
        <h3>Bill To</h3>
        <p class="name">${esc(customerName)}</p>
      </div>
      <div class="info-block" style="text-align: right;">
        <h3>Invoice Date</h3>
        <p>${esc(formattedDate)}</p>
      </div>
    </div>

    <!-- Job Summary -->
    <div class="job-summary">
      <h3>Job Description</h3>
      <p>${esc(jobSummary)}</p>
    </div>

    <!-- Line Items -->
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

    <!-- Totals -->
    <div class="totals">
      <div class="totals-box">
        <div class="totals-row">
          <span>Subtotal</span>
          <span>${formatCurrency(totalAmount)}</span>
        </div>
        <div class="totals-row total">
          <span>Total Due</span>
          <span class="amount">${formatCurrency(totalAmount)}</span>
        </div>
      </div>
    </div>

    <!-- Footer -->
    <div class="footer">
      <p>Thank you for your business.</p>
      <p class="powered">Generated with <span>QuotePilot</span></p>
    </div>
  </div>
</body>
</html>`;
}

// ── Public API ────────────────────────────────────────────────────────

export async function generateInvoicePdf(params: {
  electricianName: string;
  customerName: string;
  jobSummary: string;
  lineItems: { description: string; estimated_cost: number }[];
  totalAmount: number;
  invoiceDate: string;
  jobId: string;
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

// ── Quote PDF (same styling but labelled "Quote") ─────────────────────

function buildQuoteHtml(params: {
  electricianName: string;
  electricianPhone?: string;
  electricianEmail?: string;
  customerName: string;
  customerAddress?: string;
  jobSummary: string;
  lineItems: { description: string; estimated_cost: number }[];
  materials?: { name: string; quantity: number; estimated_cost: number }[];
  totalAmount: number;
  quoteDate: string;
  jobId: string;
  notes?: string;
  validDays?: number;
}): string {
  const {
    electricianName, electricianPhone, electricianEmail,
    customerName, customerAddress, jobSummary,
    lineItems, materials, totalAmount,
    quoteDate, jobId, notes, validDays = 30,
  } = params;

  const quoteNumber = `QT-${jobId.slice(0, 8).toUpperCase()}`;
  const formattedDate = formatDate(quoteDate);
  const validUntil = (() => {
    const d = new Date(quoteDate);
    d.setDate(d.getDate() + validDays);
    return formatDate(d.toISOString());
  })();

  const labourHtml = lineItems.map((item, idx) => `
    <tr>
      <td style="padding: 12px 16px; border-bottom: 1px solid #F0F0F0; color: #333; font-size: 14px;">${idx + 1}</td>
      <td style="padding: 12px 16px; border-bottom: 1px solid #F0F0F0; color: #333; font-size: 14px;">${esc(item.description)}</td>
      <td style="padding: 12px 16px; border-bottom: 1px solid #F0F0F0; color: #333; font-size: 14px; text-align: right; white-space: nowrap;">${formatCurrency(item.estimated_cost)}</td>
    </tr>`).join('');

  const materialsHtml = materials?.length ? `
    <h3 style="font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 1px; color: #999; margin: 24px 0 12px 0;">Materials</h3>
    <table class="items-table">
      <thead><tr>
        <th style="width: 40px;">#</th>
        <th>Item</th>
        <th style="width: 60px;">Qty</th>
        <th style="width: 120px;">Cost</th>
      </tr></thead>
      <tbody>
        ${materials.map((m, i) => `
          <tr>
            <td style="padding: 12px 16px; border-bottom: 1px solid #F0F0F0; font-size: 14px;">${i + 1}</td>
            <td style="padding: 12px 16px; border-bottom: 1px solid #F0F0F0; font-size: 14px;">${esc(m.name)}</td>
            <td style="padding: 12px 16px; border-bottom: 1px solid #F0F0F0; font-size: 14px;">${m.quantity}</td>
            <td style="padding: 12px 16px; border-bottom: 1px solid #F0F0F0; font-size: 14px; text-align: right;">${formatCurrency(m.estimated_cost * m.quantity)}</td>
          </tr>`).join('')}
      </tbody>
    </table>` : '';

  const notesHtml = notes ? `
    <div style="background: #F9FAFB; border-radius: 8px; padding: 16px 20px; margin-bottom: 24px;">
      <h3 style="font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 1px; color: #999; margin-bottom: 6px;">Notes</h3>
      <p style="font-size: 14px; color: #555; line-height: 1.6;">${esc(notes)}</p>
    </div>` : '';

  const contactHtml = (electricianPhone || electricianEmail) ? `
    <div style="margin-top: 16px;">
      ${electricianPhone ? `<p style="font-size: 13px; color: #666;">Phone: ${esc(electricianPhone)}</p>` : ''}
      ${electricianEmail ? `<p style="font-size: 13px; color: #666;">Email: ${esc(electricianEmail)}</p>` : ''}
    </div>` : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Quote ${esc(quoteNumber)}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background: #FFF; color: #333; line-height: 1.5; padding: 40px; }
    .container { max-width: 700px; margin: 0 auto; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 40px; padding-bottom: 24px; border-bottom: 3px solid #F96900; }
    .brand h1 { font-size: 28px; font-weight: 700; color: #F96900; letter-spacing: -0.5px; }
    .brand p { font-size: 13px; color: #888; margin-top: 4px; }
    .quote-label { text-align: right; }
    .quote-label h2 { font-size: 24px; font-weight: 700; color: #222; text-transform: uppercase; letter-spacing: 2px; }
    .quote-label .number { font-size: 14px; color: #666; margin-top: 4px; }
    .info-grid { display: flex; justify-content: space-between; margin-bottom: 32px; }
    .info-block h3 { font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 1px; color: #999; margin-bottom: 6px; }
    .info-block p { font-size: 14px; color: #333; margin-bottom: 2px; }
    .info-block .name { font-weight: 600; font-size: 16px; color: #222; }
    .job-summary { background: #EEF1F5; border-left: 4px solid #F96900; padding: 16px 20px; margin-bottom: 32px; border-radius: 0 8px 8px 0; }
    .job-summary h3 { font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 1px; color: #F96900; margin-bottom: 6px; }
    .job-summary p { font-size: 14px; color: #555; }
    .items-table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
    .items-table thead th { padding: 10px 16px; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 1px; color: #999; text-align: left; border-bottom: 2px solid #EEE; }
    .items-table thead th:last-child { text-align: right; }
    .totals { display: flex; justify-content: flex-end; margin-bottom: 40px; }
    .totals-box { width: 260px; }
    .totals-row { display: flex; justify-content: space-between; padding: 8px 0; font-size: 14px; color: #555; }
    .totals-row.total { border-top: 2px solid #F96900; margin-top: 8px; padding-top: 12px; font-size: 18px; font-weight: 700; color: #222; }
    .totals-row.total .amount { color: #F96900; }
    .validity { background: #F0FDF4; border: 1px solid #BBF7D0; border-radius: 8px; padding: 12px 20px; margin-bottom: 32px; text-align: center; }
    .validity p { font-size: 13px; color: #166534; }
    .footer { text-align: center; padding-top: 24px; border-top: 1px solid #EEE; }
    .footer p { font-size: 12px; color: #AAA; }
    .footer .powered { margin-top: 8px; font-size: 11px; color: #CCC; }
    .footer .powered span { color: #F96900; font-weight: 600; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="brand">
        <h1>${esc(electricianName)}</h1>
        <p>Electrical Services</p>
        ${contactHtml}
      </div>
      <div class="quote-label">
        <h2>Quote</h2>
        <p class="number">${esc(quoteNumber)}</p>
      </div>
    </div>
    <div class="info-grid">
      <div class="info-block">
        <h3>Prepared For</h3>
        <p class="name">${esc(customerName)}</p>
        ${customerAddress ? `<p>${esc(customerAddress)}</p>` : ''}
      </div>
      <div class="info-block" style="text-align: right;">
        <h3>Quote Date</h3>
        <p>${esc(formattedDate)}</p>
        <h3 style="margin-top: 12px;">Valid Until</h3>
        <p>${esc(validUntil)}</p>
      </div>
    </div>
    <div class="job-summary">
      <h3>Job Description</h3>
      <p>${esc(jobSummary)}</p>
    </div>
    <h3 style="font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 1px; color: #999; margin-bottom: 12px;">Labour</h3>
    <table class="items-table">
      <thead><tr><th style="width: 40px;">#</th><th>Description</th><th style="width: 120px;">Amount</th></tr></thead>
      <tbody>${labourHtml}</tbody>
    </table>
    ${materialsHtml}
    <div class="totals">
      <div class="totals-box">
        <div class="totals-row"><span>Subtotal</span><span>${formatCurrency(totalAmount)}</span></div>
        <div class="totals-row total"><span>Total</span><span class="amount">${formatCurrency(totalAmount)}</span></div>
      </div>
    </div>
    ${notesHtml}
    <div class="validity"><p>This quote is valid for ${validDays} days from the date above.</p></div>
    <div class="footer">
      <p>Thank you for considering our services.</p>
      <p class="powered">Generated with <span>QuotePilot</span></p>
    </div>
  </div>
</body>
</html>`;
}

/**
 * Show a native print preview of the quote PDF (iOS renders this as a full PDF preview).
 */
export async function previewQuotePdf(params: {
  electricianName: string;
  electricianPhone?: string;
  electricianEmail?: string;
  customerName: string;
  customerAddress?: string;
  jobSummary: string;
  lineItems: { description: string; estimated_cost: number }[];
  materials?: { name: string; quantity: number; estimated_cost: number }[];
  totalAmount: number;
  quoteDate: string;
  jobId: string;
  notes?: string;
}): Promise<void> {
  if (!Print) {
    Alert.alert('Unavailable', 'PDF preview is not available on this device.');
    return;
  }
  try {
    const html = buildQuoteHtml(params);
    await Print.printAsync({ html });
  } catch (err: any) {
    // User cancelled print — not an error
    if (err.message?.includes('cancelled') || err.message?.includes('canceled')) return;
    console.error('[Quote-Preview] Error:', err);
    Alert.alert('Preview Error', err.message || 'Failed to preview quote.');
  }
}

/**
 * Generate a quote PDF and return the file URI.
 */
export async function generateQuotePdfUri(params: {
  electricianName: string;
  electricianPhone?: string;
  electricianEmail?: string;
  customerName: string;
  customerAddress?: string;
  jobSummary: string;
  lineItems: { description: string; estimated_cost: number }[];
  materials?: { name: string; quantity: number; estimated_cost: number }[];
  totalAmount: number;
  quoteDate: string;
  jobId: string;
  notes?: string;
}): Promise<string | null> {
  if (!Print) {
    Alert.alert('Unavailable', 'PDF generation is not available on this device.');
    return null;
  }
  try {
    const html = buildQuoteHtml(params);
    const { uri } = await Print.printToFileAsync({ html, base64: false });
    return uri;
  } catch (err: any) {
    console.error('[Quote-PDF] Error:', err);
    Alert.alert('PDF Error', err.message || 'Failed to generate quote PDF.');
    return null;
  }
}

/**
 * Open the native email app with the quote PDF attached and a professional message.
 */
export async function sendQuoteViaEmail(params: {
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
  quoteDate: string;
  jobId: string;
  notes?: string;
}): Promise<boolean> {
  const pdfUri = await generateQuotePdfUri(params);
  if (!pdfUri) return false;

  const subject = `Quote from ${params.electricianName} — ${formatCurrency(params.totalAmount)}`;
  const body = `Hi ${params.customerName},

Thank you for your enquiry. Please find attached your quote for the following work:

${params.jobSummary}

Total: ${formatCurrency(params.totalAmount)}

This quote is valid for 30 days. If you'd like to go ahead, simply reply to this email or give me a call${params.electricianPhone ? ` on ${params.electricianPhone}` : ''}.

Kind regards,
${params.electricianName}`;

  if (MailComposer) {
    try {
      const available = await MailComposer.isAvailableAsync();
      if (available) {
        await MailComposer.composeAsync({
          recipients: [params.recipientEmail],
          subject,
          body,
          attachments: [pdfUri],
        });
        return true;
      }
    } catch (err: any) {
      console.error('[Quote-Email] MailComposer error:', err);
    }
  }

  // Fallback — open mailto link (no attachment possible)
  const mailtoUrl = `mailto:${encodeURIComponent(params.recipientEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  await Linking.openURL(mailtoUrl);
  return true;
}

/**
 * Open native email app with the invoice PDF attached and a payment link.
 */
export async function sendInvoiceViaEmail(params: {
  recipientEmail: string;
  electricianName: string;
  electricianPhone?: string;
  customerName: string;
  jobSummary: string;
  lineItems: { description: string; estimated_cost: number }[];
  totalAmount: number;
  jobId: string;
  paymentUrl: string;
}): Promise<boolean> {
  // Generate invoice PDF
  const pdfUri = await (async () => {
    if (!Print) return null;
    try {
      const html = buildInvoiceHtml({
        electricianName: params.electricianName,
        customerName: params.customerName,
        jobSummary: params.jobSummary,
        lineItems: params.lineItems,
        totalAmount: params.totalAmount,
        invoiceDate: new Date().toISOString(),
        jobId: params.jobId,
      });
      const { uri } = await Print.printToFileAsync({ html, base64: false });
      return uri;
    } catch { return null; }
  })();

  const subject = `Invoice from ${params.electricianName} — ${formatCurrency(params.totalAmount)}`;
  const body = `Hi ${params.customerName},

Please find attached your invoice for the following work:

${params.jobSummary}

Total due: ${formatCurrency(params.totalAmount)}

Pay securely online:
${params.paymentUrl}

If you have any questions, please don't hesitate to get in touch${params.electricianPhone ? ` on ${params.electricianPhone}` : ''}.

Kind regards,
${params.electricianName}`;

  if (MailComposer) {
    try {
      const available = await MailComposer.isAvailableAsync();
      if (available) {
        await MailComposer.composeAsync({
          recipients: [params.recipientEmail],
          subject,
          body,
          attachments: pdfUri ? [pdfUri] : [],
        });
        return true;
      }
    } catch (err: any) {
      console.error('[Invoice-Email] MailComposer error:', err);
    }
  }

  // Fallback — mailto
  const mailtoUrl = `mailto:${encodeURIComponent(params.recipientEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  await Linking.openURL(mailtoUrl);
  return true;
}

/**
 * Open native SMS app with a pre-filled invoice message including payment link.
 */
export function sendInvoiceViaSMS(params: {
  phone: string;
  electricianName: string;
  customerName: string;
  totalAmount: number;
  jobSummary: string;
  paymentUrl: string;
}): void {
  const body = `Hi ${params.customerName}, here's your invoice from ${params.electricianName} for ${formatCurrency(params.totalAmount)}. Pay online: ${params.paymentUrl}`;
  const smsUrl = Platform.OS === 'ios'
    ? `sms:${params.phone}&body=${encodeURIComponent(body)}`
    : `sms:${params.phone}?body=${encodeURIComponent(body)}`;
  Linking.openURL(smsUrl);
}

/**
 * Open native SMS app with a pre-filled quote message.
 */
export function sendQuoteViaSMS(params: {
  phone: string;
  electricianName: string;
  customerName: string;
  totalAmount: number;
  jobSummary: string;
}): void {
  const body = `Hi ${params.customerName}, here's your quote from ${params.electricianName} for ${formatCurrency(params.totalAmount)}. ${params.jobSummary.slice(0, 100)}${params.jobSummary.length > 100 ? '...' : ''}. Reply to confirm or call us to discuss. Thanks!`;
  const smsUrl = Platform.OS === 'ios'
    ? `sms:${params.phone}&body=${encodeURIComponent(body)}`
    : `sms:${params.phone}?body=${encodeURIComponent(body)}`;
  Linking.openURL(smsUrl);
}
