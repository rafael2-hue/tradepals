// WEB-290 — web invoice-PDF generator. Vector PDF via @react-pdf/renderer (crisp text,
// serverless-friendly, no headless browser). Mirrors the mobile invoice layout
// (sitepilot-mobile/src/lib/invoice-pdf.ts): branded header, bill-to, line items,
// subtotal/VAT/total, pay link + footer. Rendered server-side and attached to the
// invoice email (WEB-281) + the payment receipt (WEB-286), and downloadable in-app.
import {
  Document,
  Page,
  View,
  Text,
  StyleSheet,
  Image,
  Link,
  renderToBuffer,
} from "@react-pdf/renderer";

export type InvoicePdfLine = { description: string; quantity: number; unitPrice: number };

export type InvoicePdfData = {
  business: {
    name: string;
    logoUrl?: string | null;
    address?: string;
    email?: string;
    phone?: string;
    brandColor?: string;
    // WEB-411 — full company details in the top-left block. companyNumber is captured
    // in the profile today; vatNumber populates once electricians.vat_number exists
    // (mobile-repo migration), and is simply omitted until then.
    companyNumber?: string;
    vatNumber?: string;
  };
  recipient: { name: string; address?: string };
  invoiceNumber: string;
  issuedDate?: string;
  dueDate?: string;
  lineItems: InvoicePdfLine[];
  taxRate?: number;
  sectionHeading?: string;
  footerNote?: string;
  paymentUrl?: string | null;
};

const INK = "#0D0D0D";
const BLUE = "#007AFF";
const GREY = "#525252";
const FAINT = "#8E8E93";
const LINE = "#E5E5EA";

const gbp = (n: number) =>
  `£${(Number.isFinite(n) ? n : 0).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const fmtDate = (iso?: string) => {
  if (!iso) return "—";
  const d = new Date(iso);
  return isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
};

const styles = StyleSheet.create({
  page: { paddingVertical: 44, paddingHorizontal: 48, fontSize: 10, color: INK, fontFamily: "Helvetica", lineHeight: 1.5 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", borderBottomWidth: 2, paddingBottom: 22, marginBottom: 32 },
  headerLeft: { flexGrow: 1, paddingRight: 24 },
  headerRight: { alignItems: "flex-end" },
  // alignSelf flex-start pins the logo to the LEFT edge of the header (WEB-361) —
  // otherwise react-pdf centres a contained image inside its stretched flex box,
  // so it drifted right. Mirrors the mobile PDF's `display:block` logo.
  logo: { maxHeight: 40, maxWidth: 160, marginBottom: 12, objectFit: "contain", alignSelf: "flex-start" },
  bizName: { fontSize: 18, fontFamily: "Helvetica-Bold", color: INK },
  bizMeta: { fontSize: 9, color: FAINT, marginTop: 2 },
  invoiceTitle: { fontSize: 18, fontFamily: "Helvetica-Bold", color: INK, letterSpacing: 1 },
  invoiceNo: { fontSize: 10, color: GREY, marginTop: 2, textAlign: "right" },
  row: { flexDirection: "row", justifyContent: "space-between", marginBottom: 24 },
  label: { fontSize: 8, color: FAINT, fontFamily: "Helvetica-Bold", letterSpacing: 1, textTransform: "uppercase", marginBottom: 4 },
  strong: { fontSize: 12, fontFamily: "Helvetica-Bold", color: INK },
  text: { fontSize: 10, color: GREY },
  jobBox: { backgroundColor: "#F5F5F7", borderLeftWidth: 3, paddingVertical: 12, paddingHorizontal: 14, marginBottom: 22 },
  thead: { flexDirection: "row", borderBottomWidth: 1.5, borderColor: INK, paddingBottom: 6, marginBottom: 2 },
  th: { fontSize: 8, color: FAINT, fontFamily: "Helvetica-Bold", letterSpacing: 1, textTransform: "uppercase" },
  tr: { flexDirection: "row", borderBottomWidth: 1, borderColor: "#F0F0F0", paddingVertical: 8 },
  cDesc: { flex: 1, paddingRight: 8 },
  cQty: { width: 50, textAlign: "right" },
  cUnit: { width: 80, textAlign: "right" },
  cAmt: { width: 80, textAlign: "right" },
  totals: { marginTop: 16, alignItems: "flex-end" },
  totalsTable: { width: 220 },
  totalRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 },
  grandRow: { flexDirection: "row", justifyContent: "space-between", borderTopWidth: 2, borderColor: INK, paddingTop: 8, marginTop: 4 },
  grandText: { fontSize: 13, fontFamily: "Helvetica-Bold", color: INK },
  pay: { marginTop: 28, alignItems: "center" },
  payLabel: { fontSize: 8, color: INK, fontFamily: "Helvetica-Bold", letterSpacing: 1, textTransform: "uppercase", marginBottom: 4 },
  payBtn: { color: "#FFFFFF", fontFamily: "Helvetica-Bold", fontSize: 11, paddingVertical: 9, paddingHorizontal: 28, borderRadius: 6, textDecoration: "none" },
  payUrl: { fontSize: 8, color: FAINT, marginTop: 8, textDecoration: "none" },
  footer: { marginTop: 32, borderTopWidth: 1, borderColor: LINE, paddingTop: 16, alignItems: "center" },
  footerNote: { fontSize: 10, color: GREY, marginBottom: 6, textAlign: "center" },
  footerBrand: { fontSize: 8, color: FAINT },
});

function InvoiceDocument({ data }: { data: InvoicePdfData }) {
  const accent = data.business.brandColor && /^#[0-9a-fA-F]{6}$/.test(data.business.brandColor) ? data.business.brandColor : INK;
  const items = data.lineItems.filter((l) => l.description.trim());
  const lineTotal = (l: InvoicePdfLine) => (Number(l.quantity) || 0) * (Number(l.unitPrice) || 0);
  const subtotal = items.reduce((s, l) => s + lineTotal(l), 0);
  const taxRate = Number(data.taxRate) || 0;
  const taxAmount = (subtotal * taxRate) / 100;
  const total = subtotal + taxAmount;
  const bizMeta = [data.business.address, data.business.phone, data.business.email].filter(Boolean).join("  ·  ");
  // WEB-411 — a second company line: Company No. + VAT No. (each shown only when set).
  const bizReg = [
    data.business.companyNumber ? `Company No. ${data.business.companyNumber}` : null,
    data.business.vatNumber ? `VAT No. ${data.business.vatNumber}` : null,
  ]
    .filter(Boolean)
    .join("  ·  ");

  return (
    <Document title={`Invoice ${data.invoiceNumber}`}>
      <Page size="A4" style={styles.page}>
        <View style={[styles.header, { borderColor: accent }]}>
          <View style={styles.headerLeft}>
            {data.business.logoUrl ? <Image style={styles.logo} src={data.business.logoUrl} /> : null}
            <Text style={styles.bizName}>{data.business.name || "Your business"}</Text>
            {bizMeta ? <Text style={styles.bizMeta}>{bizMeta}</Text> : null}
            {bizReg ? <Text style={styles.bizMeta}>{bizReg}</Text> : null}
          </View>
          <View style={styles.headerRight}>
            <Text style={[styles.invoiceTitle, { color: accent }]}>INVOICE</Text>
            <Text style={styles.invoiceNo}>{data.invoiceNumber}</Text>
          </View>
        </View>

        <View style={styles.row}>
          <View>
            <Text style={styles.label}>Bill to</Text>
            <Text style={styles.strong}>{data.recipient.name || "Customer"}</Text>
            {data.recipient.address ? <Text style={styles.text}>{data.recipient.address}</Text> : null}
          </View>
          <View>
            <Text style={styles.label}>Issued</Text>
            <Text style={styles.text}>{fmtDate(data.issuedDate)}</Text>
            <Text style={[styles.label, { marginTop: 8 }]}>Due</Text>
            <Text style={styles.text}>{fmtDate(data.dueDate)}</Text>
          </View>
        </View>

        {data.sectionHeading ? (
          <View style={[styles.jobBox, { borderColor: accent }]}>
            <Text style={styles.label}>Description</Text>
            <Text style={styles.text}>{data.sectionHeading}</Text>
          </View>
        ) : null}

        <View style={styles.thead}>
          <Text style={[styles.th, styles.cDesc]}>Description</Text>
          <Text style={[styles.th, styles.cQty]}>Qty</Text>
          <Text style={[styles.th, styles.cUnit]}>Unit</Text>
          <Text style={[styles.th, styles.cAmt]}>Amount</Text>
        </View>
        {items.map((l, i) => (
          <View style={styles.tr} key={i}>
            <Text style={styles.cDesc}>{l.description}</Text>
            <Text style={styles.cQty}>{Number(l.quantity) || 0}</Text>
            <Text style={styles.cUnit}>{gbp(Number(l.unitPrice) || 0)}</Text>
            <Text style={styles.cAmt}>{gbp(lineTotal(l))}</Text>
          </View>
        ))}

        <View style={styles.totals}>
          <View style={styles.totalsTable}>
            <View style={styles.totalRow}>
              <Text style={styles.text}>Subtotal</Text>
              <Text style={styles.text}>{gbp(subtotal)}</Text>
            </View>
            {taxRate > 0 ? (
              <View style={styles.totalRow}>
                <Text style={styles.text}>VAT ({taxRate}%)</Text>
                <Text style={styles.text}>{gbp(taxAmount)}</Text>
              </View>
            ) : null}
            <View style={[styles.grandRow, { borderColor: accent }]}>
              <Text style={styles.grandText}>Total due</Text>
              <Text style={styles.grandText}>{gbp(total)}</Text>
            </View>
          </View>
        </View>

        {data.paymentUrl ? (
          <View style={styles.pay}>
            <Text style={styles.payLabel}>Pay online</Text>
            <Link src={data.paymentUrl} style={[styles.payBtn, { backgroundColor: BLUE }]}>
              {`Pay ${gbp(total)}`}
            </Link>
            <Link src={data.paymentUrl} style={styles.payUrl}>
              {data.paymentUrl}
            </Link>
          </View>
        ) : null}

        <View style={styles.footer}>
          {data.footerNote ? <Text style={styles.footerNote}>{data.footerNote}</Text> : null}
          <Text style={styles.footerBrand}>Generated with TradePals</Text>
        </View>
      </Page>
    </Document>
  );
}

/** Render the invoice to a PDF buffer (server-side). */
export async function renderInvoicePdf(data: InvoicePdfData): Promise<Buffer> {
  return await renderToBuffer(<InvoiceDocument data={data} />);
}
