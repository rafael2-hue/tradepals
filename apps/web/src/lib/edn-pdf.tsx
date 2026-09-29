// WEB-343 — Electrical Danger Notification PDF. Branded one-page vector PDF via
// @react-pdf/renderer (same serverless stack as the invoice/handover PDFs) for
// the "Save to Documents" path; the tool also prints the on-screen copy directly.
// Print artifact — deliberately light-only per CLAUDE.md #14.
import {
  Document,
  Page,
  View,
  Text,
  StyleSheet,
  Image,
  renderToBuffer,
} from "@react-pdf/renderer";
import { DANGER_CODE_META, type EdnFields } from "@/lib/edn";

export type EdnPdfData = {
  business: { name: string; logoUrl?: string | null; phone?: string; email?: string; brandColor?: string };
  fields: EdnFields;
};

const INK = "#0D0D0D";
const GREY = "#525252";
const FAINT = "#8E8E93";
const RED = "#C0362C";
const AMBER = "#B45309";

const fmtDate = (iso?: string) => {
  if (!iso) return "—";
  const d = new Date(iso);
  return isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
};

const styles = StyleSheet.create({
  page: { paddingVertical: 44, paddingHorizontal: 48, fontSize: 10, color: INK, fontFamily: "Helvetica", lineHeight: 1.5 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", borderBottomWidth: 2, paddingBottom: 16, marginBottom: 18 },
  logo: { maxHeight: 38, maxWidth: 150, marginBottom: 6, objectFit: "contain" },
  bizName: { fontSize: 16, fontFamily: "Helvetica-Bold", color: INK },
  bizMeta: { fontSize: 9, color: FAINT, marginTop: 2 },
  title: { fontSize: 15, fontFamily: "Helvetica-Bold", color: INK, textAlign: "right" },
  sub: { fontSize: 8, color: FAINT, marginTop: 2, textAlign: "right" },
  banner: { padding: 10, borderRadius: 4, marginBottom: 16 },
  bannerCode: { fontSize: 12, fontFamily: "Helvetica-Bold" },
  bannerMeaning: { fontSize: 9, marginTop: 2 },
  label: { fontSize: 8, color: FAINT, fontFamily: "Helvetica-Bold", letterSpacing: 1, textTransform: "uppercase", marginBottom: 3 },
  value: { fontSize: 10, color: INK, marginBottom: 12 },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  cell: { width: "50%", paddingRight: 12 },
  block: { marginBottom: 12 },
  para: { fontSize: 10, color: GREY },
  sign: { flexDirection: "row", justifyContent: "space-between", marginTop: 30, paddingTop: 12, borderTopWidth: 1, borderColor: "#E5E5EA" },
  signCol: { width: "48%" },
  signLine: { marginTop: 24, borderTopWidth: 1, borderColor: INK, paddingTop: 4, fontSize: 9, color: FAINT },
  footer: { position: "absolute", bottom: 24, left: 48, right: 48, borderTopWidth: 1, borderColor: "#E5E5EA", paddingTop: 8 },
  footerText: { fontSize: 8, color: FAINT, textAlign: "center" },
});

function EdnDocument({ data }: { data: EdnPdfData }) {
  const f = data.fields;
  const accent = data.business.brandColor && /^#[0-9a-fA-F]{6}$/.test(data.business.brandColor) ? data.business.brandColor : INK;
  const code = DANGER_CODE_META[f.dangerCode];
  const codeColor = code.tone === "high" ? RED : AMBER;
  const bizMeta = [data.business.phone, data.business.email].filter(Boolean).join("  ·  ");

  return (
    <Document title={`Electrical Danger Notification${f.reference ? ` ${f.reference}` : ""}`}>
      <Page size="A4" style={styles.page}>
        <View style={[styles.header, { borderColor: accent }]}>
          <View>
            {data.business.logoUrl ? <Image style={styles.logo} src={data.business.logoUrl} /> : null}
            <Text style={styles.bizName}>{data.business.name || "Your business"}</Text>
            {bizMeta ? <Text style={styles.bizMeta}>{bizMeta}</Text> : null}
          </View>
          <View>
            <Text style={[styles.title, { color: accent }]}>ELECTRICAL DANGER NOTIFICATION</Text>
            <Text style={styles.sub}>
              {f.reference ? `Ref ${f.reference}  ·  ` : ""}
              {fmtDate(f.date)}
              {f.time ? `  ${f.time}` : ""}
            </Text>
            <Text style={styles.sub}>Issued per BS 7671 / IET Guidance Note 3</Text>
          </View>
        </View>

        <View style={[styles.banner, { backgroundColor: codeColor + "14", borderWidth: 1, borderColor: codeColor }]}>
          <Text style={[styles.bannerCode, { color: codeColor }]}>{code.label}</Text>
          <Text style={[styles.bannerMeaning, { color: INK }]}>{code.meaning}</Text>
        </View>

        <View style={styles.grid}>
          <View style={styles.cell}>
            <Text style={styles.label}>Installation address</Text>
            <Text style={styles.value}>{f.installationAddress || "—"}</Text>
          </View>
          <View style={styles.cell}>
            <Text style={styles.label}>Location of defect</Text>
            <Text style={styles.value}>{f.defectLocation || "—"}</Text>
          </View>
        </View>

        <View style={styles.block}>
          <Text style={styles.label}>Dangerous condition observed</Text>
          <Text style={styles.para}>{f.dangerousCondition || "—"}</Text>
        </View>

        <View style={styles.block}>
          <Text style={styles.label}>Isolation status</Text>
          <Text style={styles.para}>{f.isolationStatus || "—"}</Text>
        </View>

        <View style={styles.block}>
          <Text style={styles.label}>Advice / action taken</Text>
          <Text style={styles.para}>{f.adviceActionTaken || "—"}</Text>
        </View>

        <View style={styles.sign}>
          <View style={styles.signCol}>
            <Text style={styles.label}>Issued by (contractor)</Text>
            <Text style={styles.value}>
              {f.contractorName || "—"}
              {f.contractorRegistration ? `\nReg: ${f.contractorRegistration}` : ""}
              {[f.contractorPhone, f.contractorEmail].filter(Boolean).length ? `\n${[f.contractorPhone, f.contractorEmail].filter(Boolean).join(" · ")}` : ""}
            </Text>
            <Text style={styles.signLine}>Signature</Text>
          </View>
          <View style={styles.signCol}>
            <Text style={styles.label}>Received by</Text>
            <Text style={styles.value}>
              {f.recipientName || "—"}
              {f.recipientRole ? `\n${f.recipientRole}` : ""}
              {f.recipientContact ? `\n${f.recipientContact}` : ""}
            </Text>
            <Text style={styles.signLine}>Signature</Text>
          </View>
        </View>

        <View style={styles.footer} fixed>
          <Text style={styles.footerText}>
            This notification records a dangerous condition and the action taken. Remedial work must be carried out by a competent person without delay.
          </Text>
        </View>
      </Page>
    </Document>
  );
}

/** Render the EDN to a PDF buffer (server-side). */
export async function renderEdnPdf(data: EdnPdfData): Promise<Buffer> {
  return await renderToBuffer(<EdnDocument data={data} />);
}
