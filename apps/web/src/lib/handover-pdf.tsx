// WEB-345 — client Handover / O&M pack builder. Renders the branded cover +
// contents page + a summary page per included certificate as a vector PDF via
// @react-pdf/renderer (same serverless stack as the invoice PDF, WEB-290). The
// action (tools/handover/actions.ts) then merges the actual library files
// (test-result / RAMS PDFs + images) onto the end with pdf-lib. Print artifact —
// deliberately light-only per CLAUDE.md #14.
import {
  Document,
  Page,
  View,
  Text,
  StyleSheet,
  Image,
  renderToBuffer,
} from "@react-pdf/renderer";

export type HandoverCert = {
  typeLabel: string;
  typeFull: string;
  certificateNumber: string | null;
  clientName: string | null;
  installationAddress: string | null;
  installationDescription: string | null;
  inspectionDate: string | null;
  nextInspectionDate: string | null;
  overallCondition: string | null;
  overallComments: string | null;
  contractorName: string | null;
  inspectorName: string | null;
  supplyEarthing: string | null;
  circuits: {
    number: string;
    designation: string;
    ocpd: string;
    rating: string;
    zs: string;
    irLN: string;
    rcd: string;
    polarity: boolean;
  }[];
  observations: { code: string; description: string; location: string }[];
};

export type HandoverManifestItem = { label: string; detail: string };

export type HandoverDocData = {
  business: {
    name: string;
    logoUrl?: string | null;
    address?: string;
    email?: string;
    phone?: string;
    brandColor?: string;
  };
  recipient: { name: string; address?: string };
  title: string;
  date: string;
  preparedBy: string;
  certs: HandoverCert[];
  manifest: HandoverManifestItem[];
};

const INK = "#0D0D0D";
const GREY = "#525252";
const FAINT = "#8E8E93";
const LINE = "#E5E5EA";

const fmtDate = (iso?: string | null) => {
  if (!iso) return "—";
  const d = new Date(iso);
  return isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
};

const styles = StyleSheet.create({
  page: { paddingVertical: 44, paddingHorizontal: 48, fontSize: 10, color: INK, fontFamily: "Helvetica", lineHeight: 1.5 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", borderBottomWidth: 2, paddingBottom: 18, marginBottom: 24 },
  logo: { maxHeight: 40, maxWidth: 160, marginBottom: 8, objectFit: "contain" },
  bizName: { fontSize: 18, fontFamily: "Helvetica-Bold", color: INK },
  bizMeta: { fontSize: 9, color: FAINT, marginTop: 2 },
  docTitle: { fontSize: 18, fontFamily: "Helvetica-Bold", color: INK, textAlign: "right" },
  docSub: { fontSize: 9, color: GREY, marginTop: 2, textAlign: "right" },
  row: { flexDirection: "row", justifyContent: "space-between", marginBottom: 24 },
  label: { fontSize: 8, color: FAINT, fontFamily: "Helvetica-Bold", letterSpacing: 1, textTransform: "uppercase", marginBottom: 4 },
  strong: { fontSize: 12, fontFamily: "Helvetica-Bold", color: INK },
  text: { fontSize: 10, color: GREY },
  sectionTitle: { fontSize: 12, fontFamily: "Helvetica-Bold", color: INK, marginTop: 8, marginBottom: 8 },
  contentsRow: { flexDirection: "row", borderBottomWidth: 1, borderColor: "#F0F0F0", paddingVertical: 6 },
  contentsIdx: { width: 24, color: FAINT },
  contentsLabel: { flex: 1, color: INK },
  contentsDetail: { color: FAINT, fontSize: 9 },
  certHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", borderBottomWidth: 1.5, borderColor: INK, paddingBottom: 8, marginBottom: 14 },
  certTitle: { fontSize: 14, fontFamily: "Helvetica-Bold", color: INK },
  certSub: { fontSize: 9, color: FAINT, marginTop: 2 },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  cell: { width: "50%", marginBottom: 12, paddingRight: 10 },
  thead: { flexDirection: "row", borderBottomWidth: 1, borderColor: INK, paddingBottom: 5, marginTop: 6 },
  th: { fontSize: 8, color: FAINT, fontFamily: "Helvetica-Bold", letterSpacing: 0.5, textTransform: "uppercase" },
  tr: { flexDirection: "row", borderBottomWidth: 1, borderColor: "#F0F0F0", paddingVertical: 5 },
  td: { fontSize: 9, color: GREY },
  cNo: { width: 26 },
  cDesig: { flex: 1, paddingRight: 6 },
  cOcpd: { width: 70, paddingRight: 6 },
  cNum: { width: 42, textAlign: "right" },
  obsRow: { flexDirection: "row", marginBottom: 5 },
  obsCode: { width: 26, fontFamily: "Helvetica-Bold", color: INK, fontSize: 9 },
  footer: { position: "absolute", bottom: 24, left: 48, right: 48, borderTopWidth: 1, borderColor: LINE, paddingTop: 8, flexDirection: "row", justifyContent: "space-between" },
  footerText: { fontSize: 8, color: FAINT },
});

function Field({ label, value }: { label: string; value?: string | null }) {
  return (
    <View style={styles.cell}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.text}>{value && value.trim() ? value : "—"}</Text>
    </View>
  );
}

function Footer({ business }: { business: string }) {
  return (
    <View style={styles.footer} fixed>
      <Text style={styles.footerText}>{business}</Text>
      <Text style={styles.footerText} render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
    </View>
  );
}

function HandoverDocument({ data }: { data: HandoverDocData }) {
  const accent = data.business.brandColor && /^#[0-9a-fA-F]{6}$/.test(data.business.brandColor) ? data.business.brandColor : INK;
  const bizMeta = [data.business.address, data.business.phone, data.business.email].filter(Boolean).join("  ·  ");

  return (
    <Document title={data.title}>
      {/* Cover + contents */}
      <Page size="A4" style={styles.page}>
        <View style={[styles.header, { borderColor: accent }]}>
          <View>
            {data.business.logoUrl ? <Image style={styles.logo} src={data.business.logoUrl} /> : null}
            <Text style={styles.bizName}>{data.business.name || "Your business"}</Text>
            {bizMeta ? <Text style={styles.bizMeta}>{bizMeta}</Text> : null}
          </View>
          <View>
            <Text style={[styles.docTitle, { color: accent }]}>{data.title}</Text>
            <Text style={styles.docSub}>{fmtDate(data.date)}</Text>
          </View>
        </View>

        <View style={styles.row}>
          <View>
            <Text style={styles.label}>Prepared for</Text>
            <Text style={styles.strong}>{data.recipient.name || "Customer"}</Text>
            {data.recipient.address ? <Text style={styles.text}>{data.recipient.address}</Text> : null}
          </View>
          <View>
            <Text style={styles.label}>Prepared by</Text>
            <Text style={styles.text}>{data.preparedBy || data.business.name}</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Contents</Text>
        {data.manifest.length === 0 ? (
          <Text style={styles.text}>No items included.</Text>
        ) : (
          data.manifest.map((m, i) => (
            <View style={styles.contentsRow} key={i} wrap={false}>
              <Text style={styles.contentsIdx}>{i + 1}.</Text>
              <View style={styles.contentsLabel}>
                <Text style={{ color: INK }}>{m.label}</Text>
                {m.detail ? <Text style={styles.contentsDetail}>{m.detail}</Text> : null}
              </View>
            </View>
          ))
        )}

        <Footer business={data.business.name || "TradePals"} />
      </Page>

      {/* One summary page per certificate */}
      {data.certs.map((c, ci) => (
        <Page size="A4" style={styles.page} key={ci}>
          <View style={styles.certHeader}>
            <View>
              <Text style={styles.certTitle}>{c.typeLabel}</Text>
              <Text style={styles.certSub}>{c.typeFull}</Text>
            </View>
            {c.certificateNumber ? (
              <Text style={styles.certSub}>No. {c.certificateNumber}</Text>
            ) : null}
          </View>

          <View style={styles.grid}>
            <Field label="Client" value={c.clientName} />
            <Field label="Installation address" value={c.installationAddress} />
            <Field label="Description" value={c.installationDescription} />
            <Field label="Date of inspection" value={fmtDate(c.inspectionDate)} />
            <Field label="Next inspection due" value={fmtDate(c.nextInspectionDate)} />
            <Field label="Overall assessment" value={c.overallCondition} />
            <Field label="Contractor" value={c.contractorName} />
            <Field label="Inspector" value={c.inspectorName} />
            <Field label="Supply / earthing" value={c.supplyEarthing} />
          </View>

          {c.circuits.length > 0 ? (
            <>
              <Text style={styles.sectionTitle}>Circuit details</Text>
              <View style={styles.thead}>
                <Text style={[styles.th, styles.cNo]}>No.</Text>
                <Text style={[styles.th, styles.cDesig]}>Designation</Text>
                <Text style={[styles.th, styles.cOcpd]}>OCPD</Text>
                <Text style={[styles.th, styles.cNum]}>A</Text>
                <Text style={[styles.th, styles.cNum]}>Zs</Text>
                <Text style={[styles.th, styles.cNum]}>IR</Text>
                <Text style={[styles.th, styles.cNum]}>RCD</Text>
              </View>
              {c.circuits.map((cc, i) => (
                <View style={styles.tr} key={i} wrap={false}>
                  <Text style={[styles.td, styles.cNo]}>{cc.number}</Text>
                  <Text style={[styles.td, styles.cDesig]}>{cc.designation}</Text>
                  <Text style={[styles.td, styles.cOcpd]}>{cc.ocpd}</Text>
                  <Text style={[styles.td, styles.cNum]}>{cc.rating}</Text>
                  <Text style={[styles.td, styles.cNum]}>{cc.zs}</Text>
                  <Text style={[styles.td, styles.cNum]}>{cc.irLN}</Text>
                  <Text style={[styles.td, styles.cNum]}>{cc.rcd}</Text>
                </View>
              ))}
            </>
          ) : null}

          {c.observations.length > 0 ? (
            <>
              <Text style={styles.sectionTitle}>Observations</Text>
              {c.observations.map((o, i) => (
                <View style={styles.obsRow} key={i} wrap={false}>
                  <Text style={styles.obsCode}>{o.code || "—"}</Text>
                  <Text style={[styles.td, { flex: 1 }]}>
                    {o.description}
                    {o.location ? ` — ${o.location}` : ""}
                  </Text>
                </View>
              ))}
            </>
          ) : null}

          {c.overallComments ? (
            <>
              <Text style={styles.sectionTitle}>Comments</Text>
              <Text style={styles.text}>{c.overallComments}</Text>
            </>
          ) : null}

          <Footer business={data.business.name || "TradePals"} />
        </Page>
      ))}
    </Document>
  );
}

/** Render the handover cover + cert summary pages to a PDF buffer (server-side). */
export async function renderHandoverBase(data: HandoverDocData): Promise<Buffer> {
  return await renderToBuffer(<HandoverDocument data={data} />);
}
