import { EICRCertificate, EICRCircuit, EICRObservation, EICRObservationCode, EICRInspectionOutcome, INSPECTION_SCHEDULE_ITEMS } from '../types/eicr';

// Try to import expo-print and expo-sharing (may not be available in Expo Go)
let Print: any = null;
let Sharing: any = null;
try {
  Print = require('expo-print');
} catch {
  console.log('[EICR-PDF] expo-print not available');
}
try {
  Sharing = require('expo-sharing');
} catch {
  console.log('[EICR-PDF] expo-sharing not available');
}

// ── Colour maps ──────────────────────────────────────────────────────

const codeLabels: Record<EICRObservationCode, string> = {
  'C1': 'C1 \u2014 Danger present',
  'C2': 'C2 \u2014 Potentially dangerous',
  'C3': 'C3 \u2014 Improvement recommended',
  'FI': 'FI \u2014 Further investigation',
  'N/A': 'N/A',
};

const outcomeColors: Record<EICRInspectionOutcome, { bg: string; text: string }> = {
  '\u2713': { bg: '#E8F5E9', text: '#2E7D32' },
  'C1': { bg: '#FFE5E5', text: '#CC0000' },
  'C2': { bg: '#FFF3E0', text: '#CC7A00' },
  'C3': { bg: '#FFFDE7', text: '#BF8F00' },
  'FI': { bg: '#E3F2FD', text: '#1565C0' },
  'N/A': { bg: '#F5F5F5', text: '#757575' },
  'LIM': { bg: '#F3E5F5', text: '#7B1FA2' },
  'N/V': { bg: '#ECEFF1', text: '#546E7A' },
};

const codeHtmlColors: Record<EICRObservationCode, string> = {
  'C1': '#CC0000',
  'C2': '#CC7A00',
  'C3': '#BF8F00',
  'FI': '#1565C0',
  'N/A': '#757575',
};

// ── Helpers ──────────────────────────────────────────────────────────

function esc(str: string | undefined | null): string {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDate(dateStr: string | undefined): string {
  if (!dateStr) return '';
  try {
    return new Date(dateStr).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

function getOutcomeForItem(cert: EICRCertificate, itemId: string): EICRInspectionOutcome {
  return (cert.inspectionOutcomes?.[itemId] as EICRInspectionOutcome) || '\u2713';
}

function outcomeClass(outcome: EICRInspectionOutcome): string {
  const c = outcomeColors[outcome] || outcomeColors['\u2713'];
  return `background:${c.bg};color:${c.text};`;
}

// SPT-302 — render a captured signature data URL as an inline <img>
// sized to fit a PDF signature cell. Returns '' when the role hasn't
// been signed yet, so the cell stays visually empty instead of broken.
function sigImg(
  cert: EICRCertificate,
  role: 'inspector' | 'installer' | 'designer' | 'authoriser',
): string {
  const dataUrl = cert.signatures?.[role];
  if (!dataUrl) return '';
  return `<img src="${dataUrl}" alt="" style="max-height:28px;max-width:140px;display:block;" />`;
}

function val(v: string | number | boolean | undefined | null, suffix: string = ''): string {
  if (v === undefined || v === null || v === '') return '';
  // SPT-246 follow-up - wrap rendered values in `<span class="filled">`
  // so the in-app preview can highlight filled fields with a subtle
  // blue background. The PDF export stays unstyled (no .filled CSS
  // in the PDF, so the spans are invisible) - same HTML reused in
  // both contexts; only the preview adds the highlight stylesheet.
  return `<span class="filled">${esc(String(v))}${suffix}</span>`;
}

// ── System type checkboxes ───────────────────────────────────────────

function buildSystemTypeCheckboxes(supplyType?: string): string {
  const types = ['TN-S', 'TN-C-S', 'TT', 'TN-C', 'IT'];
  const normalised = (supplyType || '').toUpperCase().replace(/[^A-Z-]/g, '');
  return types.map(t => {
    const checked = normalised.includes(t.replace(/-/g, ''));
    return `<span class="checkbox">${checked ? '<span style="font-family:serif;">&#9746;</span>' : '<span style="font-family:serif;">&#9744;</span>'} ${t}</span>`;
  }).join(' ');
}

// ── Inspection schedule HTML ─────────────────────────────────────────

function buildInspectionScheduleHtml(cert: EICRCertificate): string {
  const sections = new Map<number, typeof INSPECTION_SCHEDULE_ITEMS>();
  for (const item of INSPECTION_SCHEDULE_ITEMS) {
    if (!sections.has(item.section)) sections.set(item.section, []);
    sections.get(item.section)!.push(item);
  }

  let html = '';
  for (const [sectionNum, items] of sections) {
    const sectionTitle = items[0].sectionTitle;
    html += `<tr><td colspan="3" class="schedule-section-header">Section ${sectionNum}: ${esc(sectionTitle)}</td></tr>`;
    for (const item of items) {
      const outcome = getOutcomeForItem(cert, item.id);
      const style = outcomeClass(outcome);
      html += `<tr>
        <td class="schedule-id">${item.id}</td>
        <td class="schedule-desc">${esc(item.description)}</td>
        <td class="schedule-outcome"><span class="outcome-badge" style="${style}">${outcome}</span></td>
      </tr>`;
    }
  }
  return html;
}

// ── Circuit schedule HTML ────────────────────────────────────────────

function buildCircuitScheduleHtml(cert: EICRCertificate): string {
  if (cert.circuits.length === 0) {
    return '<tr><td colspan="17" style="text-align:center;padding:12px;color:#999;">No circuits recorded</td></tr>';
  }

  return cert.circuits.map((c) => `<tr>
    <td>${c.circuitNumber}</td>
    <td>${esc(c.circuitDesignation)}</td>
    <td>${esc(c.typeOfWiring)}</td>
    <td>${esc(c.referenceMethod)}</td>
    <td>${esc(c.overcurrentDevice)}</td>
    <td>${c.overcurrentRating || ''}</td>
    <td>${c.rcdPresent ? (c.rcdRating ? c.rcdRating + 'mA' : 'Yes') : 'No'}</td>
    <td>${esc(c.conductorSizeLive) || '-'}</td>
    <td>${esc(c.conductorSizeCpc) || '-'}</td>
    <td>${c.insulationResistanceLN != null ? c.insulationResistanceLN : '-'}</td>
    <td>${c.insulationResistanceLPE != null ? c.insulationResistanceLPE : '-'}</td>
    <td>${c.insulationResistanceNPE != null ? c.insulationResistanceNPE : '-'}</td>
    <td>${c.continuityR1R2 != null ? c.continuityR1R2 : '-'}</td>
    <td>${c.continuityR2 != null ? c.continuityR2 : '-'}</td>
    <td>${c.zs != null ? c.zs : '-'}</td>
    <td>${c.polarity ? '\u2713' : '\u2717'}</td>
    <td>${c.observationCode ? `<span style="color:${codeHtmlColors[c.observationCode] || '#757575'};font-weight:bold;">${c.observationCode}</span>` : '-'}</td>
  </tr>`).join('');
}

// ── Observation rows ─────────────────────────────────────────────────

function buildObservationRows(observations: EICRObservation[]): string {
  if (observations.length === 0) {
    return '<tr><td colspan="5" style="text-align:center;padding:12px;color:#999;">No observations \u2014 installation satisfactory</td></tr>';
  }

  return observations.map((obs, i) => `<tr>
    <td>${i + 1}</td>
    <td>${esc(obs.observation)}</td>
    <td>${esc(obs.location) || '-'}</td>
    <td><span style="color:${codeHtmlColors[obs.code] || '#757575'};font-weight:bold;">${obs.code}</span></td>
    <td>${esc(obs.recommendation) || '-'}</td>
  </tr>`).join('');
}

// ── Main HTML builder ────────────────────────────────────────────────

function buildEICRHtml(cert: EICRCertificate): string {
  const overallLabel = cert.overallCondition === 'satisfactory' ? 'SATISFACTORY' : 'UNSATISFACTORY';
  const wrongLabel = cert.overallCondition === 'satisfactory' ? 'UNSATISFACTORY' : 'SATISFACTORY';
  const certNum = cert.certificateNumber || `EICR-${new Date(cert.createdAt).getFullYear()}-${cert.id?.slice(-6)?.toUpperCase() || '000000'}`;
  const inspDate = formatDate(cert.dateOfInspection);
  const nextDate = formatDate(cert.dateOfNextInspection);
  const chk = (v: boolean | undefined) => v ? '<span style="font-family:serif;">&#9746;</span>' : '<span style="font-family:serif;">&#9744;</span>';
  // SPT-246 follow-up - tag filled values with .filled so the preview
  // stylesheet can highlight them (same as the module-level val()).
  // Empty falls through to the dotted-line placeholder; no highlight.
  const fv = (v: string | number | boolean | undefined | null, fb: string = ''): string => {
    const s = (v === undefined || v === null || v === '') ? fb : String(v);
    if (!s) return '<span style="border-bottom:1px dotted #000;display:inline-block;min-width:60px;">&nbsp;</span>';
    return `<strong class="filled">${esc(s)}</strong>`;
  };

  // Premises type
  const descL = (cert.installationDescription || '').toLowerCase();
  const isResidential = descL.includes('residential') || descL.includes('house') || descL.includes('flat') || descL.includes('domestic');
  const isCommercial = descL.includes('commercial') || descL.includes('office') || descL.includes('shop');
  const isIndustrial = descL.includes('industrial') || descL.includes('factory') || descL.includes('warehouse');

  const css = `@page { margin: 0; size: A4; }
* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: Arial, Helvetica, sans-serif; font-size: 8pt; color: #000; line-height: 1.25; background: #fff; padding: 5mm 8mm; }
table.f { width: 100%; border-collapse: collapse; }
table.f td, table.f th { border: 1px solid #000; padding: 2px 4px; font-size: 8pt; vertical-align: top; }
.hdr { background: #f5f5f5; font-weight: bold; font-size: 10pt; padding: 4px 6px; }
.title-block { border: 1px solid #000; padding: 6px 8px; position: relative; }
.title-block h1 { font-size: 12pt; font-weight: bold; text-transform: uppercase; margin: 0; }
.title-block .sub { font-size: 8pt; }
.title-block .rno { position: absolute; top: 6px; right: 10px; font-size: 8pt; }
.dots { border-bottom: 1px dotted #000; display: inline-block; min-width: 60px; }
.ci { font-size: 8pt; margin-right: 6px; white-space: nowrap; }
.bi { margin-right: 8px; font-size: 8pt; white-space: nowrap; }
.pb { page-break-after: always; }
.decl { font-size: 7pt; line-height: 1.35; padding: 3px 5px; border: 1px solid #000; border-top: none; }
table.sig { width: 100%; border-collapse: collapse; }
table.sig td { border: 1px solid #000; padding: 1px 4px; font-size: 7.5pt; height: 16px; }
table.sig .sl { font-size: 7pt; width: 75px; }
table.obs { width: 100%; border-collapse: collapse; }
table.obs th { background: #f5f5f5; border: 1px solid #000; padding: 3px 5px; font-size: 7.5pt; text-align: left; font-weight: bold; }
table.obs td { border: 1px solid #000; padding: 2px 5px; font-size: 7.5pt; }
table.insp { width: 100%; border-collapse: collapse; }
table.insp td, table.insp th { border: 1px solid #000; padding: 1px 3px; font-size: 7.5pt; vertical-align: top; }
table.insp th { background: #f5f5f5; font-weight: bold; font-size: 7pt; text-align: center; }
table.ct { width: 100%; border-collapse: collapse; font-size: 6.5pt; }
table.ct th { background: #f5f5f5; border: 1px solid #000; padding: 1px 2px; font-size: 6pt; text-align: center; font-weight: bold; line-height: 1.2; }
table.ct td { border: 1px solid #000; padding: 1px 2px; text-align: center; font-size: 6.5pt; }
.footer { text-align: center; margin-top: 6px; font-size: 6pt; color: #888; }
.strikethrough { text-decoration: line-through; color: #999; }
.schedule-section-header { background: #f5f5f5; font-weight: bold; font-size: 8pt; padding: 3px 5px; }
.schedule-id { text-align: center; font-weight: bold; width: 40px; }
.schedule-desc { font-size: 7pt; }
.schedule-outcome { width: 50px; text-align: center; }
.outcome-badge { display: inline-block; padding: 1px 4px; border-radius: 2px; font-size: 7pt; font-weight: bold; min-width: 24px; text-align: center; }
.checkbox { font-size: 10pt; margin-right: 6px; white-space: nowrap; }`;

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${css}</style></head><body>

<!-- ===== PAGE 1 ===== -->
<div class="title-block">
  <span class="rno">Report No.: ${fv(certNum)}</span>
  <h1>Electrical Installation Condition Report</h1>
</div>

<table class="f"><tr><td colspan="4" class="hdr">SECTION A. DETAILS OF THE PERSON ORDERING THE REPORT</td></tr>
<tr><td style="font-size:7pt;width:50px;">Name:</td><td colspan="3">${fv(cert.clientName)}</td></tr>
<tr><td style="font-size:7pt;">Address:</td><td colspan="3">${fv(cert.clientAddress)}</td></tr>
${cert.clientPhone ? `<tr><td style="font-size:7pt;">Tel:</td><td>${fv(cert.clientPhone)}</td><td style="font-size:7pt;">Email:</td><td>${fv(cert.clientEmail)}</td></tr>` : ''}
</table>

<table class="f"><tr><td colspan="4" class="hdr">SECTION B. REASON FOR PRODUCING THIS REPORT</td></tr>
<tr><td colspan="2">${fv(cert.reasonForInspection)}</td><td style="font-size:7pt;width:200px;">Date(s) on which inspection and testing was carried out:</td><td>${fv(inspDate)}</td></tr>
</table>

<table class="f"><tr><td colspan="4" class="hdr">SECTION C. DETAILS OF THE INSTALLATION</td></tr>
<tr><td style="font-size:7pt;width:80px;">Occupier:</td><td colspan="3">${fv(cert.installationOccupier)}</td></tr>
<tr><td style="font-size:7pt;">Address:</td><td colspan="3">${fv(cert.installationAddress)}</td></tr>
<tr><td colspan="4" style="font-size:7pt;padding:2px 4px;">Description of premises: &nbsp;
<span class="ci">${chk(isResidential)} Residential</span>
<span class="ci">${chk(isCommercial)} Commercial</span>
<span class="ci">${chk(isIndustrial)} Industrial</span>
<span class="ci">${chk(!isResidential && !isCommercial && !isIndustrial && !!cert.installationDescription)} Other</span>
</td></tr>
<tr><td style="font-size:7pt;">Estimated age of wiring:</td><td>${fv(cert.estimatedAgeOfWiring)} years</td><td style="font-size:7pt;">Evidence of additions/alterations?</td><td>Yes ${chk(cert.evidenceOfAlterations === true)}  No ${chk(cert.evidenceOfAlterations === false)}  Not apparent ${chk(cert.evidenceOfAlterations === undefined)}</td></tr>
<tr><td style="font-size:7pt;">Installation records available?</td><td>Yes ${chk(cert.installationRecordsAvailable === true)}  No ${chk(cert.installationRecordsAvailable === false)}</td><td style="font-size:7pt;">Date of last inspection:</td><td>${fv(formatDate(cert.dateOfLastInspection))}</td></tr>
</table>

<table class="f"><tr><td colspan="2" class="hdr">SECTION D. EXTENT AND LIMITATIONS</td></tr>
<tr><td style="font-size:7pt;width:160px;">Extent of the installation covered by this report:</td><td>${fv(cert.extentOfInstallation, 'The whole of the installation')}</td></tr>
<tr><td style="font-size:7pt;">Agreed limitations:</td><td>${fv(cert.agreedLimitations)}</td></tr>
<tr><td style="font-size:7pt;">Operational limitations:</td><td>${fv(cert.operationalLimitations)}</td></tr>
</table>

<table class="f"><tr><td colspan="2" class="hdr">SECTION E. SUMMARY OF THE CONDITION OF THE INSTALLATION</td></tr>
<tr><td style="font-size:7pt;width:160px;">General condition of the installation:</td><td>${fv(cert.overallComments)}</td></tr>
<tr><td style="font-size:7pt;">Overall assessment:</td><td style="font-size:10pt;font-weight:bold;">${overallLabel} / <span class="strikethrough">${wrongLabel}</span></td></tr>
</table>

<table class="f"><tr><td colspan="2" class="hdr">SECTION F. RECOMMENDATIONS</td></tr>
<tr><td style="font-size:7pt;width:160px;">Date of next inspection:</td><td>${fv(nextDate)}</td></tr>
<tr><td style="font-size:7pt;">Recommended interval:</td><td>${cert.dateOfNextInspection && cert.dateOfInspection ? fv(cert.dateOfNextInspection) : '<span class="dots">&nbsp;</span> years/months'}</td></tr>
</table>

<table class="f"><tr><td colspan="4" class="hdr">SECTION G. DECLARATION</td></tr>
<tr><td colspan="2" style="background:#f5f5f5;font-weight:bold;font-size:7.5pt;">Inspected and tested by:</td><td colspan="2" style="background:#f5f5f5;font-weight:bold;font-size:7.5pt;">Report authorised for issue by:</td></tr>
<tr><td style="font-size:7pt;width:60px;">Name:</td><td>${fv(cert.inspectorName || cert.contractorName)}</td><td style="font-size:7pt;width:60px;">Name:</td><td>${fv(cert.authoriserName || cert.inspectorName || cert.contractorName)}</td></tr>
<tr><td style="font-size:7pt;">Signature:</td><td>${sigImg(cert, 'inspector')}</td><td style="font-size:7pt;">Signature:</td><td>${sigImg(cert, 'authoriser')}</td></tr>
<tr><td style="font-size:7pt;">Position:</td><td>${fv(cert.inspectorPosition)}</td><td style="font-size:7pt;">Position:</td><td>${fv(cert.authoriserPosition || cert.inspectorPosition)}</td></tr>
<tr><td style="font-size:7pt;">Date:</td><td>${fv(formatDate(cert.inspectorSignatureDate) || inspDate)}</td><td style="font-size:7pt;">Date:</td><td>${fv(formatDate(cert.authoriserSignatureDate) || formatDate(cert.inspectorSignatureDate) || inspDate)}</td></tr>
<tr><td style="font-size:7pt;">For and on behalf of:</td><td>${fv(cert.contractorName)}</td><td style="font-size:7pt;">For and on behalf of:</td><td>${fv(cert.contractorName)}</td></tr>
</table>

<table class="f"><tr><td class="hdr">SECTION H. SCHEDULE(S)</td></tr>
<tr><td style="font-size:7pt;padding:3px 5px;">The schedule(s) of inspection, circuit details and test results are attached.</td></tr>
</table>

<div class="footer">Generated by TradePals</div>
<div class="pb"></div>

<!-- ===== PAGE 2 ===== -->
<table class="f" style="margin-bottom:0;"><tr><td style="text-align:right;font-size:8pt;padding:2px 5px;">Report No.: ${fv(certNum)}</td></tr></table>

<table class="f"><tr><td colspan="4" class="hdr">SECTION I. SUPPLY CHARACTERISTICS AND EARTHING ARRANGEMENTS</td></tr>
<tr>
<th style="background:#f5f5f5;font-weight:bold;font-size:7pt;width:25%;">Earthing arrangements</th>
<th style="background:#f5f5f5;font-weight:bold;font-size:7pt;width:25%;">Number and Type of Live Conductors</th>
<th style="background:#f5f5f5;font-weight:bold;font-size:7pt;width:25%;">Nature of Supply Parameters</th>
<th style="background:#f5f5f5;font-weight:bold;font-size:7pt;width:25%;">Supply Protective Device</th>
</tr>
<tr>
<td style="font-size:7pt;line-height:1.5;">TN-C ${chk(cert.supplyType?.toUpperCase().includes('TN-C') && !cert.supplyType?.toUpperCase().includes('TN-C-S'))}<br>TN-S ${chk(cert.supplyType?.toUpperCase().includes('TN-S'))}<br>TN-C-S ${chk(cert.supplyType?.toUpperCase().includes('TN-C-S'))}<br>TT ${chk(cert.supplyType?.toUpperCase().includes('TT'))}<br>IT ${chk(cert.supplyType?.toUpperCase().includes('IT'))}</td>
<td style="font-size:7pt;line-height:1.5;">AC ${chk(true)} &nbsp; DC ${chk(false)}<br>1-phase 2-wire ${chk((cert.supplyPhases || 1) === 1)}<br>2-phase 3-wire ${chk(false)}<br>3-phase 3-wire ${chk((cert.supplyPhases || 1) === 3)}<br>3-phase 4-wire ${chk(false)}</td>
<td style="font-size:7pt;line-height:1.5;">Nominal voltage, U/U<sub>o</sub> (V) ${fv(cert.supplyVoltage)}<br>Nominal frequency, f (Hz) ${fv(cert.supplyFrequency, '50')}<br>Prospective fault current, I<sub>pf</sub> (kA) ${fv(cert.prospectiveFaultCurrent)}<br>External loop impedance, Z<sub>e</sub> (&Omega;) ${fv(cert.externalLoopImpedance)}</td>
<td style="font-size:7pt;line-height:1.5;">BS (EN) ${fv(cert.mainSwitchBsStandard)}<br>Type ${fv(cert.supplyProtectiveDevice)}<br>Rated current (A) ${fv(cert.supplyNominalCurrent)}</td>
</tr>
</table>
<table class="f" style="margin-top:-1px;"><tr><td style="font-size:7pt;padding:2px 5px;">Confirmation of supply polarity ${chk(cert.supplyPolarityConfirmed)} &nbsp;&nbsp;&nbsp; Other sources of supply ${chk(false)}</td></tr></table>

<table class="f"><tr><td colspan="4" class="hdr">SECTION J. PARTICULARS OF INSTALLATION</td></tr>
<tr>
<td style="font-size:7pt;width:150px;">Means of Earthing</td>
<td><span class="ci">${chk(!!cert.meansOfEarthing?.toLowerCase().includes('distributor'))} Distributor's facility</span> <span class="ci">${chk(!!cert.meansOfEarthing?.toLowerCase().includes('electrode'))} Installation earth electrode</span></td>
<td style="font-size:7pt;width:120px;">Maximum Demand (A)</td>
<td>${fv(cert.maximumDemand)}</td>
</tr>
<tr><td style="font-size:7pt;">Details of Installation Earth Electrode</td><td colspan="3">${fv(cert.earthingType)}</td></tr>
</table>

<table class="f" style="margin-top:-1px;">
<tr><td colspan="4" style="background:#f5f5f5;font-weight:bold;font-size:7pt;">Main Protective Conductors</td></tr>
<tr><td style="font-size:7pt;width:180px;">Earthing conductor: material</td><td>${fv(cert.earthingConductorMaterial || cert.mainEarthConductorSize)}</td><td style="font-size:7pt;width:60px;">csa (mm&sup2;)</td><td>${fv(cert.earthingConductorCsa || cert.mainEarthConductorSize)}</td></tr>
<tr><td style="font-size:7pt;">Main protective bonding conductors: material</td><td>${fv(cert.bondingConductorMaterial)}</td><td style="font-size:7pt;">csa (mm&sup2;)</td><td>${fv(cert.bondingConductorCsa || cert.mainBondingConductorSize)}</td></tr>
<tr><td colspan="4" style="font-size:7pt;padding:2px 4px;">To: &nbsp; <span class="bi">${chk(cert.waterBonded)} Water</span> <span class="bi">${chk(cert.gasBonded)} Gas</span> <span class="bi">${chk(cert.oilBonded)} Oil</span> <span class="bi">${chk(cert.structuralSteelBonded)} Structural steel</span> <span class="bi">${chk(cert.lightningProtectionBonded)} Lightning protection</span> <span class="bi">${chk(!!cert.additionalBondingOtherServices || !!cert.otherBonding)} Other: ${esc(cert.additionalBondingOtherServices || cert.otherBonding || '')}</span></td></tr>
</table>

<table class="f"><tr><td colspan="6" class="hdr">MAIN SWITCH / SWITCH-FUSE / CIRCUIT-BREAKER / RCD</td></tr>
<tr><td style="font-size:7pt;width:80px;">Location</td><td>${fv(cert.mainSwitchLocation || cert.consumerUnitLocation)}</td><td style="font-size:7pt;width:90px;">Current rating (A)</td><td>${fv(cert.mainSwitchRatedCurrent)}</td><td style="font-size:7pt;width:100px;">Fuse/device rating (A)</td><td>${fv(cert.mainSwitchFuseRating)}</td></tr>
<tr><td style="font-size:7pt;">BS (EN)</td><td>${fv(cert.mainSwitchBsStandard)}</td><td style="font-size:7pt;">Voltage rating (V)</td><td>${fv(cert.mainSwitchRatedVoltage)}</td><td style="font-size:7pt;">No. of poles</td><td>${fv(cert.mainSwitchNumberOfPoles)}</td></tr>
</table>

${cert.frontEndRcdPresent ? `<table class="f" style="margin-top:-1px;">
<tr><td colspan="6" style="background:#f5f5f5;font-weight:bold;font-size:7pt;">If RCD main switch</td></tr>
<tr><td style="font-size:7pt;width:80px;">RCD Type</td><td>${fv(cert.frontEndRcdType)}</td><td style="font-size:7pt;width:160px;">Rated residual operating current, I&Delta;n (mA)</td><td>${fv(cert.frontEndRcdRatedCurrent)}</td><td style="font-size:7pt;width:100px;">Rated time delay</td><td>${cert.frontEndRcdSType ? fv('S-type') : fv('None')}</td></tr>
<tr><td style="font-size:7pt;">Measured operating time (ms)</td><td colspan="5">${fv(cert.frontEndRcdOperatingTime)}</td></tr>
</table>` : ''}

<table class="obs"><tr><td colspan="5" class="hdr">SECTION K. OBSERVATIONS</td></tr>
<tr><th style="width:30px;">No.</th><th>Observation / Recommendation</th><th style="width:80px;">Location</th><th style="width:35px;">Code</th><th>Remedial Action</th></tr>
${buildObservationRows(cert.observations)}
</table>

<table class="f" style="margin-top:4px;">
<tr><td colspan="4" style="font-size:7pt;padding:2px 5px;"><strong>Classification codes:</strong> &nbsp; C1 = Danger present. Risk of injury. Immediate remedial action required. &nbsp; C2 = Potentially dangerous. Urgent remedial action required. &nbsp; C3 = Improvement recommended. &nbsp; FI = Further investigation required.</td></tr>
</table>

<div class="footer">Generated by TradePals</div>
<div class="pb"></div>

<!-- ===== PAGE 3-4: INSPECTION SCHEDULE ===== -->
<table class="f" style="margin-bottom:0;"><tr><td style="text-align:right;font-size:8pt;padding:2px 5px;">Report No.: ${fv(certNum)}</td></tr></table>

<table class="f"><tr><td colspan="3" class="hdr">CONDITION REPORT INSPECTION SCHEDULE</td></tr></table>

<table class="insp">
<tr><th style="width:40px;">Item</th><th>Description</th><th style="width:50px;">Outcome</th></tr>
${buildInspectionScheduleHtml(cert)}
<tr><td colspan="3" style="font-size:6.5pt;padding:1px 4px;">Outcome: &nbsp; \u2713 = Acceptable condition &nbsp;&nbsp; C1 = Danger present &nbsp;&nbsp; C2 = Potentially dangerous &nbsp;&nbsp; C3 = Improvement recommended &nbsp;&nbsp; FI = Further investigation &nbsp;&nbsp; N/A = Not applicable &nbsp;&nbsp; LIM = Limitation &nbsp;&nbsp; N/V = Not verified</td></tr>
</table>

<div class="footer">Generated by TradePals</div>
<div class="pb"></div>

<!-- ===== PAGE 5: CIRCUIT DETAILS ===== -->
<table class="f" style="margin-bottom:0;"><tr><td style="text-align:right;font-size:8pt;padding:2px 5px;">Report No.: ${fv(certNum)}</td></tr></table>
<table class="f"><tr><td colspan="16" class="hdr">SCHEDULE OF CIRCUIT DETAILS</td></tr></table>
<table class="f" style="margin-top:-1px;margin-bottom:2px;">
<tr><td style="font-size:7pt;">Distribution board ref: ${fv((cert as any).distributionBoardRef)}</td><td style="font-size:7pt;">Location: ${fv(cert.consumerUnitLocation)}</td><td style="font-size:7pt;">DB designation: ${fv((cert as any).dbDesignation)}</td></tr>
</table>
<table class="ct">
<thead><tr>
<th>1<br>Circuit<br>No.</th>
<th>2<br>Circuit<br>designation</th>
<th>3<br>Type of<br>wiring</th>
<th>4<br>Reference<br>method</th>
<th>5<br>No. of<br>points<br>served</th>
<th>6<br>Live<br>csa<br>mm&sup2;</th>
<th>7<br>cpc<br>csa<br>mm&sup2;</th>
<th>8<br>Max<br>disconn.<br>time (s)</th>
<th>9<br>Overcurrent<br>device<br>BS(EN)</th>
<th>10<br>Type</th>
<th>11<br>Rating<br>(A)</th>
<th>12<br>Breaking<br>capacity<br>(kA)</th>
<th>13<br>Max<br>permitted<br>Zs (&Omega;)</th>
<th>14<br>RCD<br>BS(EN)<br>Type</th>
<th>15<br>I&Delta;n<br>(mA)</th>
<th>16<br>Rating<br>(A)</th>
</tr></thead>
<tbody>
${cert.circuits.length === 0 ? '<tr><td colspan="16" style="text-align:center;padding:6px;font-size:7pt;">No circuits recorded</td></tr>' :
  cert.circuits.map(c => `<tr>
    <td>${c.circuitNumber}</td>
    <td style="text-align:left;">${esc(c.circuitDesignation)}</td>
    <td>${esc(c.typeOfWiring)}</td>
    <td>${esc(c.referenceMethod)}</td>
    <td></td>
    <td>${esc(c.conductorSizeLive) || ''}</td>
    <td>${esc(c.conductorSizeCpc) || ''}</td>
    <td>${c.maxDisconnectionTime != null ? c.maxDisconnectionTime : ''}</td>
    <td>${esc(c.overcurrentDevice)}</td>
    <td></td>
    <td>${c.overcurrentRating || ''}</td>
    <td>${c.ipf != null ? c.ipf : ''}</td>
    <td></td>
    <td>${c.rcdPresent ? 'A' : ''}</td>
    <td>${c.rcdPresent ? (c.rcdRating || '') : ''}</td>
    <td>${c.overcurrentRating || ''}</td>
  </tr>`).join('')}
${cert.circuits.length < 12 ? Array(12 - cert.circuits.length).fill('<tr>' + '<td>&nbsp;</td>'.repeat(16) + '</tr>').join('') : ''}
</tbody>
</table>

<div class="footer">Generated by TradePals</div>
<div class="pb"></div>

<!-- ===== PAGE 6: TEST RESULTS ===== -->
<table class="f" style="margin-bottom:0;"><tr><td style="text-align:right;font-size:8pt;padding:2px 5px;">Report No.: ${fv(certNum)}</td></tr></table>
<table class="f"><tr><td colspan="15" class="hdr">SCHEDULE OF TEST RESULTS</td></tr></table>
<table class="f" style="margin-top:-1px;margin-bottom:2px;">
<tr><td style="font-size:7pt;">Distribution board ref: ${fv((cert as any).distributionBoardRef)}</td><td style="font-size:7pt;">Test instrument serial no: ${fv((cert as any).testInstrumentSerial)}</td></tr>
</table>
<table class="ct">
<thead><tr>
<th>Circuit<br>No.</th>
<th>17<br>r1<br>line<br>(&Omega;)</th>
<th>18<br>rn<br>neutral<br>(&Omega;)</th>
<th>19<br>r2<br>cpc<br>(&Omega;)</th>
<th>20<br>(R1+R2)<br>or R2<br>(&Omega;)</th>
<th>21<br>R2<br>(&Omega;)</th>
<th>22<br>Test<br>voltage<br>(V)</th>
<th>23<br>Live-Live<br>(M&Omega;)</th>
<th>24<br>Live-Earth<br>(M&Omega;)</th>
<th>25<br>Polarity</th>
<th>26<br>Maximum<br>measured Zs<br>(&Omega;)</th>
<th>27<br>RCD disconn.<br>time (ms)<br>&times;1</th>
<th>28<br>Test button<br>operation</th>
<th>29<br>Manual test<br>button<br>operation</th>
<th>30<br>Remarks</th>
</tr></thead>
<tbody>
${cert.circuits.length === 0 ? '<tr><td colspan="15" style="text-align:center;padding:6px;font-size:7pt;">No test results recorded</td></tr>' :
  cert.circuits.map(c => `<tr>
    <td>${c.circuitNumber}</td>
    <td></td>
    <td></td>
    <td></td>
    <td>${c.continuityR1R2 != null ? c.continuityR1R2 : ''}</td>
    <td>${c.continuityR2 != null ? c.continuityR2 : ''}</td>
    <td></td>
    <td>${c.insulationResistanceLN != null ? c.insulationResistanceLN : ''}</td>
    <td>${c.insulationResistanceLPE != null ? c.insulationResistanceLPE : ''}</td>
    <td>${c.polarity ? '\u2713' : '\u2717'}</td>
    <td>${c.zs != null ? c.zs : ''}</td>
    <td>${c.rcdPresent && c.rcdTripTime ? c.rcdTripTime : ''}</td>
    <td>\u2713</td>
    <td></td>
    <td style="text-align:left;font-size:6pt;">${c.observationCode ? '<strong>' + c.observationCode + '</strong>' : ''} ${esc(c.observations)}</td>
  </tr>`).join('')}
${cert.circuits.length < 12 ? Array(12 - cert.circuits.length).fill('<tr>' + '<td>&nbsp;</td>'.repeat(15) + '</tr>').join('') : ''}
</tbody>
</table>

<table class="f" style="margin-top:6px;">
<tr><td style="font-size:7pt;width:80px;">Tested by (name)</td><td style="min-width:100px;">${fv(cert.inspectorName || cert.contractorName)}</td><td style="font-size:7pt;width:60px;">Signature</td><td style="min-width:80px;">${sigImg(cert, 'inspector')}</td><td style="font-size:7pt;width:40px;">Date</td><td>${fv(formatDate(cert.inspectorSignatureDate) || inspDate)}</td></tr>
</table>

<div class="footer">Report #${esc(certNum)} &mdash; Generated by TradePals</div>

</body></html>`;
}

// ── Public exports (unchanged API) ───────────────────────────────────

export async function generateEICRPdf(certificate: EICRCertificate): Promise<string> {
  if (!Print) {
    throw new Error('expo-print is not available');
  }

  const html = buildEICRHtml(certificate);
  const { uri } = await Print.printToFileAsync({
    html,
    base64: false,
  });

  return uri;
}

export async function shareEICRPdf(certificate: EICRCertificate): Promise<void> {
  const uri = await generateEICRPdf(certificate);

  if (Sharing && await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: 'Share EICR Certificate',
      UTI: 'com.adobe.pdf',
    });
  } else {
    throw new Error('Sharing is not available on this device');
  }
}

export async function emailEICRPdf(certificate: EICRCertificate, email: string): Promise<void> {
  // For MVP, we use the share sheet which includes email as an option.
  await shareEICRPdf(certificate);
}

// ── EIC PDF Generation ──────────────────────────────────────────────


function buildEICHtml(cert: EICRCertificate): string {
  const certNum = cert.certificateNumber || `EIC-${new Date(cert.createdAt).getFullYear()}-${cert.id?.slice(-6)?.toUpperCase() || '000000'}`;
  const inspDate = formatDate(cert.dateOfInspection);
  const chk = (v: boolean | undefined) => v ? '<span style="font-family:serif;">&#9746;</span>' : '<span style="font-family:serif;">&#9744;</span>';

  // Installation type flags
  const dl = (cert.installationDescription || '').toLowerCase();
  const isNew = dl.includes('new installation') || dl.includes('new install');
  const isAdd = dl.includes('addition');
  const isAlt = dl.includes('alteration');

  // EIC Schedule of Inspections (14 items)
  const eicItems = [
    { id: '1.0', desc: 'Connections verified at the point(s) of supply' },
    { id: '2.0', desc: 'Earthing and bonding arrangements verified' },
    { id: '3.0', desc: 'Confirmation that the installation will be connected to a suitable supply' },
    { id: '4.0', desc: 'Parallel or switched alternative sources of supply correctly terminated' },
    { id: '5.0', desc: 'Means of basic protection (insulation, enclosures, barriers, SELV, PELV)' },
    { id: '6.0', desc: 'Means of fault protection (EEBADS, use of Class II equipment, non-conducting location, earth-free local equipotential bonding, electrical separation)' },
    { id: '7.0', desc: 'Prevention of mutual detrimental influence \u2014 separation/segregation of Band I and Band II circuits or use of Band II insulation; separation of safety circuits' },
    { id: '8.0', desc: 'Identification and notices \u2014 presence and correctness of danger notices and other warning notices, labels, circuit charts and schedules' },
    { id: '9.0', desc: 'Selection of equipment and protective measures appropriate to external influences' },
    { id: '10.0', desc: 'Selection of equipment and protective measures to prevent the spread of fire' },
    { id: '11.0', desc: 'Protection against overcurrent' },
    { id: '12.0', desc: 'Confirmation that circuits have been designed, constructed, inspected and tested to meet the requirements of BS 7671' },
    { id: '13.0', desc: 'Additional protection by RCD(s) not exceeding 30mA' },
    { id: '14.0', desc: 'Protection against voltage disturbances and electromagnetic influences' },
  ];

  const inspRows = eicItems.map(item => {
    const o = (cert.inspectionOutcomes?.[item.id] as EICRInspectionOutcome) || '\u2713';
    return `<tr><td style="text-align:center;font-weight:bold;width:35px;">${item.id}</td><td style="font-size:7pt;">${esc(item.desc)}</td><td style="text-align:center;width:45px;font-weight:bold;">${o}</td></tr>`;
  }).join('');

  // Value helper
  // SPT-246 follow-up - tag filled values with .filled so the preview
  // stylesheet can highlight them (same as the module-level val()).
  // Empty falls through to the dotted-line placeholder; no highlight.
  const fv = (v: string | number | boolean | undefined | null, fb: string = ''): string => {
    const s = (v === undefined || v === null || v === '') ? fb : String(v);
    if (!s) return '<span style="border-bottom:1px dotted #000;display:inline-block;min-width:60px;">&nbsp;</span>';
    return `<strong class="filled">${esc(s)}</strong>`;
  };

  const css = `@page { margin: 0; size: A4; }
* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: Arial, Helvetica, sans-serif; font-size: 8pt; color: #000; line-height: 1.25; background: #fff; padding: 5mm 8mm; }
table.f { width: 100%; border-collapse: collapse; }
table.f td, table.f th { border: 1px solid #000; padding: 2px 4px; font-size: 8pt; vertical-align: top; }
.hdr { background: #f5f5f5; font-weight: bold; font-size: 10pt; padding: 4px 6px; }
.title-block { border: 1px solid #000; padding: 6px 8px; position: relative; }
.title-block h1 { font-size: 12pt; font-weight: bold; text-transform: uppercase; margin: 0; }
.title-block .sub { font-size: 8pt; }
.title-block .cno { position: absolute; top: 6px; right: 10px; font-size: 8pt; }
.decl { font-size: 7pt; line-height: 1.35; padding: 3px 5px; border: 1px solid #000; border-top: none; }
.decl p { margin-bottom: 3px; }
.decl .dlbl { font-weight: bold; font-size: 7pt; margin-top: 2px; }
table.sig { width: 100%; border-collapse: collapse; }
table.sig td { border: 1px solid #000; padding: 1px 4px; font-size: 7.5pt; height: 16px; }
table.sig .sl { font-size: 7pt; width: 75px; }
.pb { page-break-after: always; }
.dots { border-bottom: 1px dotted #000; display: inline-block; min-width: 60px; }
.ci { font-size: 8pt; margin-right: 6px; white-space: nowrap; }
.bi { margin-right: 8px; font-size: 8pt; white-space: nowrap; }
table.ct { width: 100%; border-collapse: collapse; font-size: 6.5pt; }
table.ct th { background: #f5f5f5; border: 1px solid #000; padding: 1px 2px; font-size: 6pt; text-align: center; font-weight: bold; line-height: 1.2; }
table.ct td { border: 1px solid #000; padding: 1px 2px; text-align: center; font-size: 6.5pt; }
.footer { text-align: center; margin-top: 6px; font-size: 6pt; color: #888; }`;

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${css}</style></head><body>

<!-- ===== PAGE 1 ===== -->
<div class="title-block">
  <span class="cno">Certificate No.: ${fv(certNum)}</span>
  <h1>Electrical Installation Certificate</h1>
  <div class="sub">(REQUIREMENTS FOR ELECTRICAL INSTALLATIONS &mdash; BS 7671)</div>
</div>

<table class="f"><tr><td colspan="4" class="hdr">DETAILS OF THE CLIENT</td></tr>
<tr><td colspan="4">${fv(cert.clientName)}${cert.clientAddress ? ', ' + fv(cert.clientAddress) : ''}${cert.clientPhone ? ' &nbsp; Tel: ' + fv(cert.clientPhone) : ''}</td></tr></table>

<table class="f"><tr><td colspan="4" class="hdr">INSTALLATION ADDRESS</td></tr>
<tr><td colspan="4">${fv(cert.installationAddress)}${cert.installationOccupier ? ' &nbsp; (Occupier: ' + fv(cert.installationOccupier) + ')' : ''}</td></tr></table>

<table class="f"><tr><td colspan="4" class="hdr">DESCRIPTION AND EXTENT OF THE INSTALLATION</td></tr>
<tr><td style="font-size:7pt;width:200px;">Description of installation:</td><td colspan="3">${fv(cert.installationDescription)}</td></tr>
<tr><td style="font-size:7pt;">Extent of installation covered by this Certificate:</td><td colspan="3">${fv(cert.extentOfInstallation, 'The whole of the installation')}</td></tr>
<tr><td colspan="4" style="text-align:right;padding:2px 4px;font-size:8pt;">
  <span class="ci">${chk(isNew)} New installation</span>
  <span class="ci">${chk(isAdd)} Addition to an existing installation</span>
  <span class="ci">${chk(isAlt)} Alteration to an existing installation</span>
</td></tr></table>

<table class="f"><tr><td class="hdr">FOR DESIGN</td></tr></table>
<div class="decl">
<p>I/We, being the person(s) responsible for the design of the electrical installation (as indicated by my/our signatures below), particulars of which are described above, having exercised reasonable skill and care when carrying out the design, hereby declare that the design work for which I/we have been responsible is to the best of my/our knowledge and belief in accordance with BS 7671:2018, amended to ${fv(cert.bsEdition, '............')} (date) except for the departures, if any, detailed as follows:</p>
<p class="dlbl">Details of departures from BS 7671 (Regulations 120.3, 133.1.3 and 133.5):</p>
<p>${fv(cert.agreedLimitations, 'None')}</p>
<p class="dlbl">Details of permitted exceptions (Regulation 411.3.3). Where applicable, a suitable risk assessment(s) must be attached to this Certificate.</p>
<p style="text-align:right;">Risk assessment attached ${chk(false)}</p>
</div>
<table class="sig">
<tr><td class="sl">Signature</td><td>${sigImg(cert, 'designer')}</td><td class="sl">Date</td><td>${fv(formatDate(cert.designerSignatureDate) || inspDate)}</td><td class="sl">Name</td><td>${fv(cert.designerName || cert.contractorName)}</td><td style="font-size:7pt;width:80px;">Designer No 1</td></tr>
<tr><td class="sl">Signature</td><td></td><td class="sl">Date</td><td></td><td class="sl">Name</td><td></td><td style="font-size:7pt;">Designer No 2**</td></tr>
</table>

<table class="f"><tr><td class="hdr">FOR CONSTRUCTION</td></tr></table>
<div class="decl">
<p>I/We, being the person(s) responsible for the construction of the electrical installation (as indicated by my/our signatures below), particulars of which are described above, having exercised reasonable skill and care when carrying out the construction, hereby declare that the construction work for which I/we have been responsible is to the best of my/our knowledge and belief in accordance with BS 7671:2018, amended to ${fv(cert.bsEdition, '............')} (date) except for the departures, if any, detailed as follows:</p>
<p class="dlbl">Details of departures from BS 7671 (Regulations 120.3, 133.1.3 and 133.5):</p>
<p>${fv(cert.operationalLimitations, 'None')}</p>
</div>
<table class="sig">
<tr><td class="sl">Signature</td><td>${sigImg(cert, 'installer')}</td><td class="sl">Date</td><td>${fv(formatDate(cert.installerSignatureDate) || inspDate)}</td><td class="sl">Name</td><td>${fv(cert.installerName || cert.contractorName)}</td><td style="font-size:7pt;width:80px;">Constructor</td></tr>
</table>

<table class="f"><tr><td class="hdr">FOR INSPECTION AND TESTING</td></tr></table>
<div class="decl">
<p>I/We, being the person(s) responsible for the inspection and testing of the electrical installation (as indicated by my/our signatures below), particulars of which are described above, having exercised reasonable skill and care when carrying out the inspection and testing, hereby declare that the work for which I/we have been responsible is to the best of my/our knowledge and belief in accordance with BS 7671:2018, amended to ${fv(cert.bsEdition, '............')} (date) except for the departures, if any, detailed as follows:</p>
<p class="dlbl">Details of departures from BS 7671 (Regulations 120.3, 133.1.3 and 133.5):</p>
<p>${fv(cert.overallComments, 'None')}</p>
</div>
<table class="sig">
<tr><td class="sl">Signature</td><td>${sigImg(cert, 'inspector')}</td><td class="sl">Date</td><td>${fv(formatDate(cert.inspectorSignatureDate) || inspDate)}</td><td class="sl">Name</td><td>${fv(cert.inspectorName || cert.contractorName)}</td><td style="font-size:7pt;width:80px;">Inspector</td></tr>
</table>

<table class="f"><tr><td class="hdr">NEXT INSPECTION</td></tr>
<tr><td style="padding:3px 5px;font-size:7.5pt;">I/We, the designer(s), recommend this installation is further inspected and tested after an interval of not more than <strong>${cert.dateOfNextInspection ? fv(formatDate(cert.dateOfNextInspection)) : '<span class="dots">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span> years/months'}</strong>.</td></tr></table>

<div class="pb"></div>

<!-- ===== PAGE 2 ===== -->
<table class="f" style="margin-bottom:0;"><tr><td colspan="6" style="text-align:right;font-size:8pt;border:1px solid #000;padding:2px 5px;">Certificate No.: ${fv(certNum)}</td></tr></table>

<table class="f"><tr><td colspan="6" class="hdr">PARTICULARS OF SIGNATORIES TO THE ELECTRICAL INSTALLATION CERTIFICATE</td></tr>
<tr><td colspan="6" style="background:#f5f5f5;font-weight:bold;font-size:7.5pt;">Designer (No 1)</td></tr>
<tr><td style="font-size:7pt;width:50px;">Name:</td><td>${fv(cert.designerName || cert.contractorName)}</td><td style="font-size:7pt;width:60px;">Company:</td><td>${fv(cert.contractorName)}</td><td style="font-size:7pt;width:55px;">Postcode:</td><td></td></tr>
<tr><td style="font-size:7pt;">Address:</td><td colspan="3">${fv(cert.contractorAddress)}</td><td style="font-size:7pt;">Tel No:</td><td>${fv(cert.contractorPhone)}</td></tr>
<tr><td colspan="6" style="background:#f5f5f5;font-weight:bold;font-size:7.5pt;">Designer (No 2)</td></tr>
<tr><td style="font-size:7pt;">Name:</td><td></td><td style="font-size:7pt;">Company:</td><td></td><td style="font-size:7pt;">Postcode:</td><td></td></tr>
<tr><td style="font-size:7pt;">Address:</td><td colspan="3"></td><td style="font-size:7pt;">Tel No:</td><td></td></tr>
<tr><td colspan="6" style="background:#f5f5f5;font-weight:bold;font-size:7.5pt;">Constructor</td></tr>
<tr><td style="font-size:7pt;">Name:</td><td>${fv(cert.installerName || cert.contractorName)}</td><td style="font-size:7pt;">Company:</td><td>${fv(cert.contractorName)}</td><td style="font-size:7pt;">Postcode:</td><td></td></tr>
<tr><td style="font-size:7pt;">Address:</td><td colspan="3">${fv(cert.contractorAddress)}</td><td style="font-size:7pt;">Tel No:</td><td>${fv(cert.contractorPhone)}</td></tr>
<tr><td colspan="6" style="background:#f5f5f5;font-weight:bold;font-size:7.5pt;">Inspector</td></tr>
<tr><td style="font-size:7pt;">Name:</td><td>${fv(cert.inspectorName || cert.contractorName)}</td><td style="font-size:7pt;">Company:</td><td>${fv(cert.contractorName)}</td><td style="font-size:7pt;">Postcode:</td><td></td></tr>
<tr><td style="font-size:7pt;">Address:</td><td colspan="3">${fv(cert.contractorAddress)}</td><td style="font-size:7pt;">Tel No:</td><td>${fv(cert.contractorPhone)}</td></tr>
</table>

<table class="f"><tr><td colspan="4" class="hdr">SUPPLY CHARACTERISTICS AND EARTHING ARRANGEMENTS</td></tr>
<tr>
<th style="background:#f5f5f5;font-weight:bold;font-size:7pt;width:25%;">Earthing arrangements</th>
<th style="background:#f5f5f5;font-weight:bold;font-size:7pt;width:25%;">Number and Type of Live Conductors</th>
<th style="background:#f5f5f5;font-weight:bold;font-size:7pt;width:25%;">Nature of Supply Parameters</th>
<th style="background:#f5f5f5;font-weight:bold;font-size:7pt;width:25%;">Supply Protective Device</th>
</tr>
<tr>
<td style="font-size:7pt;line-height:1.5;">TN-C ${chk(cert.supplyType?.toUpperCase().includes('TN-C') && !cert.supplyType?.toUpperCase().includes('TN-C-S'))}<br>TN-S ${chk(cert.supplyType?.toUpperCase().includes('TN-S'))}<br>TN-C-S ${chk(cert.supplyType?.toUpperCase().includes('TN-C-S'))}<br>TT ${chk(cert.supplyType?.toUpperCase().includes('TT'))}<br>IT ${chk(cert.supplyType?.toUpperCase().includes('IT'))}</td>
<td style="font-size:7pt;line-height:1.5;">AC ${chk(true)} &nbsp; DC ${chk(false)}<br>1-phase 2-wire ${chk((cert.supplyPhases || 1) === 1)}<br>2-phase 3-wire ${chk(false)}<br>3-phase 3-wire ${chk((cert.supplyPhases || 1) === 3)}<br>3-phase 4-wire ${chk(false)}</td>
<td style="font-size:7pt;line-height:1.5;">Nominal voltage, U/U<sub>o</sub> (V) ${fv(cert.supplyVoltage)}<br>Nominal frequency, f (Hz) ${fv(cert.supplyFrequency, '50')}<br>Prospective fault current, I<sub>pf</sub> (kA) ${fv(cert.prospectiveFaultCurrent)}<br>External loop impedance, Z<sub>e</sub> (&Omega;) ${fv(cert.externalLoopImpedance)}</td>
<td style="font-size:7pt;line-height:1.5;">BS (EN) ${fv(cert.mainSwitchBsStandard)}<br>Type ${fv(cert.supplyProtectiveDevice)}<br>Rated current (A) ${fv(cert.supplyNominalCurrent)}</td>
</tr>
</table>
<table class="f" style="margin-top:-1px;"><tr><td style="font-size:7pt;padding:2px 5px;">Confirmation of supply polarity ${chk(cert.supplyPolarityConfirmed)} &nbsp;&nbsp;&nbsp; Other sources of supply (as detailed on attached schedule) ${chk(false)}</td></tr></table>

<table class="f"><tr><td colspan="4" class="hdr">PARTICULARS OF INSTALLATION REFERRED TO IN THE CERTIFICATE</td></tr>
<tr>
<td style="font-size:7pt;width:150px;">Means of Earthing</td>
<td><span class="ci">${chk(!!cert.meansOfEarthing?.toLowerCase().includes('distributor'))} Distributor's facility</span> <span class="ci">${chk(!!cert.meansOfEarthing?.toLowerCase().includes('electrode'))} Installation earth electrode</span></td>
<td style="font-size:7pt;width:120px;">Maximum Demand (A)</td>
<td>${fv(cert.maximumDemand)}</td>
</tr>
<tr><td style="font-size:7pt;">Details of Installation Earth Electrode</td><td colspan="3">${fv(cert.earthingType)}</td></tr>
</table>

<table class="f" style="margin-top:-1px;">
<tr><td colspan="4" style="background:#f5f5f5;font-weight:bold;font-size:7pt;">Main Protective Conductors</td></tr>
<tr><td style="font-size:7pt;width:180px;">Earthing conductor: material</td><td>${fv(cert.earthingConductorMaterial || cert.mainEarthConductorSize)}</td><td style="font-size:7pt;width:60px;">csa (mm&sup2;)</td><td>${fv(cert.earthingConductorCsa || cert.mainEarthConductorSize)}</td></tr>
<tr><td style="font-size:7pt;">Main protective bonding conductors: material</td><td>${fv(cert.bondingConductorMaterial)}</td><td style="font-size:7pt;">csa (mm&sup2;)</td><td>${fv(cert.bondingConductorCsa || cert.mainBondingConductorSize)}</td></tr>
<tr><td colspan="4" style="font-size:7pt;padding:2px 4px;">To: &nbsp; <span class="bi">${chk(cert.waterBonded)} Water</span> <span class="bi">${chk(cert.gasBonded)} Gas</span> <span class="bi">${chk(cert.oilBonded)} Oil</span> <span class="bi">${chk(cert.structuralSteelBonded)} Structural steel</span> <span class="bi">${chk(cert.lightningProtectionBonded)} Lightning protection</span> <span class="bi">${chk(!!cert.additionalBondingOtherServices || !!cert.otherBonding)} Other: ${esc(cert.additionalBondingOtherServices || cert.otherBonding || '')}</span></td></tr>
</table>

<table class="f"><tr><td colspan="6" class="hdr">MAIN SWITCH / SWITCH-FUSE / CIRCUIT-BREAKER / RCD</td></tr>
<tr><td style="font-size:7pt;width:80px;">Location</td><td>${fv(cert.mainSwitchLocation || cert.consumerUnitLocation)}</td><td style="font-size:7pt;width:90px;">Current rating (A)</td><td>${fv(cert.mainSwitchRatedCurrent)}</td><td style="font-size:7pt;width:100px;">Fuse/device rating (A)</td><td>${fv(cert.mainSwitchFuseRating)}</td></tr>
<tr><td style="font-size:7pt;">BS (EN)</td><td>${fv(cert.mainSwitchBsStandard)}</td><td style="font-size:7pt;">Voltage rating (V)</td><td>${fv(cert.mainSwitchRatedVoltage)}</td><td style="font-size:7pt;">No. of poles</td><td>${fv(cert.mainSwitchNumberOfPoles)}</td></tr>
</table>

${cert.frontEndRcdPresent ? `<table class="f" style="margin-top:-1px;">
<tr><td colspan="6" style="background:#f5f5f5;font-weight:bold;font-size:7pt;">If RCD main switch</td></tr>
<tr><td style="font-size:7pt;width:80px;">RCD Type</td><td>${fv(cert.frontEndRcdType)}</td><td style="font-size:7pt;width:160px;">Rated residual operating current, I&Delta;n (mA)</td><td>${fv(cert.frontEndRcdRatedCurrent)}</td><td style="font-size:7pt;width:100px;">Rated time delay</td><td>${cert.frontEndRcdSType ? fv('S-type') : fv('None')}</td></tr>
<tr><td style="font-size:7pt;">Measured operating time (ms)</td><td colspan="5">${fv(cert.frontEndRcdOperatingTime)}</td></tr>
</table>` : ''}

<table class="f"><tr><td colspan="3" class="hdr">SCHEDULE OF INSPECTIONS</td></tr>
<tr><th style="background:#f5f5f5;font-weight:bold;font-size:7pt;width:35px;">Item</th><th style="background:#f5f5f5;font-weight:bold;font-size:7pt;">Description</th><th style="background:#f5f5f5;font-weight:bold;font-size:7pt;width:45px;">Outcome</th></tr>
${inspRows}
<tr><td colspan="3" style="font-size:6.5pt;padding:1px 4px;">Outcome: &nbsp; \u2713 = Satisfactory &nbsp;&nbsp; N/A = Not applicable &nbsp;&nbsp; Where outcome is other than satisfactory, use observation/code in Comments on Existing Installation section below.</td></tr>
</table>

<table class="f"><tr><td class="hdr">COMMENTS ON EXISTING INSTALLATION (where applicable)</td></tr>
<tr><td style="min-height:30px;padding:3px 5px;font-size:7.5pt;">${esc(cert.overallComments) || (cert.observations.length > 0 ? cert.observations.map(o => esc(o.observation)).join('; ') : '')}</td></tr></table>

<div class="footer">Generated by TradePals</div>
<div class="pb"></div>

<!-- ===== PAGE 3: CIRCUIT DETAILS ===== -->
<table class="f" style="margin-bottom:0;"><tr><td style="text-align:right;font-size:8pt;padding:2px 5px;">Certificate No.: ${fv(certNum)}</td></tr></table>
<table class="f"><tr><td colspan="16" class="hdr">SCHEDULE OF CIRCUIT DETAILS</td></tr></table>
<table class="f" style="margin-top:-1px;margin-bottom:2px;">
<tr><td style="font-size:7pt;">Distribution board ref: ${fv((cert as any).distributionBoardRef)}</td><td style="font-size:7pt;">Location: ${fv(cert.consumerUnitLocation)}</td><td style="font-size:7pt;">DB designation: ${fv((cert as any).dbDesignation)}</td></tr>
</table>
<table class="ct">
<thead><tr>
<th>1<br>Circuit<br>No.</th>
<th>2<br>Circuit<br>designation</th>
<th>3<br>Type of<br>wiring</th>
<th>4<br>Reference<br>method</th>
<th>5<br>No. of<br>points<br>served</th>
<th>6<br>Live<br>csa<br>mm&sup2;</th>
<th>7<br>cpc<br>csa<br>mm&sup2;</th>
<th>8<br>Max<br>disconn.<br>time (s)</th>
<th>9<br>Overcurrent<br>device<br>BS(EN)</th>
<th>10<br>Type</th>
<th>11<br>Rating<br>(A)</th>
<th>12<br>Breaking<br>capacity<br>(kA)</th>
<th>13<br>Max<br>permitted<br>Zs (&Omega;)</th>
<th>14<br>RCD<br>BS(EN)<br>Type</th>
<th>15<br>I&Delta;n<br>(mA)</th>
<th>16<br>Rating<br>(A)</th>
</tr></thead>
<tbody>
${cert.circuits.length === 0 ? '<tr><td colspan="16" style="text-align:center;padding:6px;font-size:7pt;">No circuits recorded</td></tr>' :
  cert.circuits.map(c => `<tr>
    <td>${c.circuitNumber}</td>
    <td style="text-align:left;">${esc(c.circuitDesignation)}</td>
    <td>${esc(c.typeOfWiring)}</td>
    <td>${esc(c.referenceMethod)}</td>
    <td></td>
    <td>${esc(c.conductorSizeLive) || ''}</td>
    <td>${esc(c.conductorSizeCpc) || ''}</td>
    <td>${c.maxDisconnectionTime != null ? c.maxDisconnectionTime : ''}</td>
    <td>${esc(c.overcurrentDevice)}</td>
    <td></td>
    <td>${c.overcurrentRating || ''}</td>
    <td>${c.ipf != null ? c.ipf : ''}</td>
    <td></td>
    <td>${c.rcdPresent ? 'A' : ''}</td>
    <td>${c.rcdPresent ? (c.rcdRating || '') : ''}</td>
    <td>${c.overcurrentRating || ''}</td>
  </tr>`).join('')}
${cert.circuits.length < 12 ? Array(12 - cert.circuits.length).fill('<tr>' + '<td>&nbsp;</td>'.repeat(16) + '</tr>').join('') : ''}
</tbody>
</table>
<div class="footer">Generated by TradePals</div>
<div class="pb"></div>

<!-- ===== PAGE 4: TEST RESULTS ===== -->
<table class="f" style="margin-bottom:0;"><tr><td style="text-align:right;font-size:8pt;padding:2px 5px;">Certificate No.: ${fv(certNum)}</td></tr></table>
<table class="f"><tr><td colspan="15" class="hdr">SCHEDULE OF TEST RESULTS</td></tr></table>
<table class="f" style="margin-top:-1px;margin-bottom:2px;">
<tr><td style="font-size:7pt;">Distribution board ref: ${fv((cert as any).distributionBoardRef)}</td><td style="font-size:7pt;">Test instrument serial no: ${fv((cert as any).testInstrumentSerial)}</td></tr>
</table>
<table class="ct">
<thead><tr>
<th>Circuit<br>No.</th>
<th>17<br>r1<br>line<br>(&Omega;)</th>
<th>18<br>rn<br>neutral<br>(&Omega;)</th>
<th>19<br>r2<br>cpc<br>(&Omega;)</th>
<th>20<br>(R1+R2)<br>or R2<br>(&Omega;)</th>
<th>21<br>R2<br>(&Omega;)</th>
<th>22<br>Test<br>voltage<br>(V)</th>
<th>23<br>Live-Live<br>(M&Omega;)</th>
<th>24<br>Live-Earth<br>(M&Omega;)</th>
<th>25<br>Polarity</th>
<th>26<br>Maximum<br>measured Zs<br>(&Omega;)</th>
<th>27<br>RCD disconn.<br>time (ms)<br>&times;1</th>
<th>28<br>Test button<br>operation</th>
<th>29<br>Manual test<br>button<br>operation</th>
<th>30<br>Remarks</th>
</tr></thead>
<tbody>
${cert.circuits.length === 0 ? '<tr><td colspan="15" style="text-align:center;padding:6px;font-size:7pt;">No test results recorded</td></tr>' :
  cert.circuits.map(c => `<tr>
    <td>${c.circuitNumber}</td>
    <td></td>
    <td></td>
    <td></td>
    <td>${c.continuityR1R2 != null ? c.continuityR1R2 : ''}</td>
    <td>${c.continuityR2 != null ? c.continuityR2 : ''}</td>
    <td></td>
    <td>${c.insulationResistanceLN != null ? c.insulationResistanceLN : ''}</td>
    <td>${c.insulationResistanceLPE != null ? c.insulationResistanceLPE : ''}</td>
    <td>${c.polarity ? '\u2713' : '\u2717'}</td>
    <td>${c.zs != null ? c.zs : ''}</td>
    <td>${c.rcdPresent && c.rcdTripTime ? c.rcdTripTime : ''}</td>
    <td>\u2713</td>
    <td></td>
    <td style="text-align:left;font-size:6pt;">${c.observationCode ? '<strong>' + c.observationCode + '</strong>' : ''} ${esc(c.observations)}</td>
  </tr>`).join('')}
${cert.circuits.length < 12 ? Array(12 - cert.circuits.length).fill('<tr>' + '<td>&nbsp;</td>'.repeat(15) + '</tr>').join('') : ''}
</tbody>
</table>

<table class="f" style="margin-top:6px;">
<tr><td style="font-size:7pt;width:80px;">Tested by (name)</td><td style="min-width:100px;">${fv(cert.inspectorName || cert.contractorName)}</td><td style="font-size:7pt;width:60px;">Signature</td><td style="min-width:80px;">${sigImg(cert, 'inspector')}</td><td style="font-size:7pt;width:40px;">Date</td><td>${fv(formatDate(cert.inspectorSignatureDate) || inspDate)}</td></tr>
</table>

<div class="footer">Certificate #${esc(certNum)} &mdash; Generated by TradePals</div>

</body></html>`;
}

export async function generateEICPdf(certificate: EICRCertificate): Promise<string> {
  if (!Print) throw new Error('expo-print is not available');
  const html = buildEICHtml(certificate);
  const { uri } = await Print.printToFileAsync({ html, base64: false });
  return uri;
}

// ── MEIWC PDF Generation ────────────────────────────────────────────

function buildMEIWCHtml(cert: EICRCertificate): string {
  const chk = (v: boolean | undefined) => v ? '<span style="font-family:serif;">&#9746;</span>' : '<span style="font-family:serif;">&#9744;</span>';
  // SPT-246 follow-up - tag filled values with .filled so the preview
  // stylesheet can highlight them (same as val()). Empty falls through
  // to the dotted-line placeholder; no highlight.
  const fld = (v: string) => v ? `<strong class="filled">${esc(v)}</strong>` : '<span class="dots">&nbsp;</span>';

  // SPT-302 follow-up — MEIWC fields are RAW values; fld() does the
  // wrapping + escaping. Previous version wrapped each value with val()
  // first, then passed to fld(), which double-wrapped + escaped the
  // span tags so they rendered as literal text on the PDF.
  const toStr = (v: unknown): string =>
    v === undefined || v === null || v === '' ? '' : String(v);
  const a = cert as any;
  const certNo = toStr(cert.certificateNumber);
  const clientDetails = toStr(cert.clientName);
  const dateCompleted = formatDate(cert.dateOfInspection);
  const installAddr = toStr(cert.installationAddress);
  const descWork = toStr(cert.descriptionOfWork);
  const departures = toStr(a.meiwcDepartures);
  const riskAssessAttached = !!a.meiwcRiskAssessmentAttached;
  const existingComments = toStr(a.meiwcExistingInstallationComments);

  // Part 2
  const st = (cert.supplyType || '').toUpperCase().replace(/[^A-Z-]/g, '');
  const isTNS = st.includes('TN-S') && !st.includes('TN-C-S');
  const isTNCS = st.includes('TN-C-S');
  const isTT = st.includes('TT');
  const zdb = toStr(a.meiwcZdb || cert.externalLoopImpedance);
  const earthCond = !!a.meiwcEarthingConductorPresent;

  // Part 3
  const dbRef = toStr(a.meiwcDbReference);
  const dbLoc = toStr(a.meiwcDbLocation || cert.consumerUnitLocation);
  const circNo = toStr(cert.meiwcCircuitDesignation);
  const circDesc = toStr(a.meiwcCircuitDescription || cert.meiwcCircuitType);
  const refMeth = toStr(a.meiwcRefMethod);
  const liveMm = toStr(a.meiwcLiveConductorSize);
  const cpcMm = toStr(a.meiwcCpcConductorSize);
  const ocpdBs = toStr(a.meiwcOcpdBs);
  const ocpdType = toStr(cert.meiwcCircuitType);
  const ocpdRating = toStr(cert.meiwcCircuitRating);
  const rcdBs = toStr(a.meiwcRcdBs);
  const rcdType = toStr(a.meiwcRcdType);
  const rcdRat = toStr(cert.meiwcRcdRating);
  const rcdIdn = toStr(a.meiwcRcdIdn || cert.meiwcRcdRating);
  const afddBs = toStr(a.meiwcAfddBs);
  const afddRat = toStr(a.meiwcAfddRating);
  const spdBs = toStr(a.meiwcSpdBs);
  const spdType = toStr(a.meiwcSpdType);

  // Part 4
  const r1r2 = toStr(cert.meiwcContinuity);
  const r2Only = toStr(a.meiwcR2);
  const ringL = toStr(a.meiwcRingL);
  const ringN = toStr(a.meiwcRingN);
  const ringCpc = toStr(a.meiwcRingCpc);
  const insTV = toStr(a.meiwcInsulationTestVoltage);
  const insLL = toStr(a.meiwcInsulationLiveLive);
  const insLE = toStr(cert.meiwcInsulationResistance);
  const polSat = !!cert.meiwcPolarity;
  const zsVal = toStr(cert.meiwcEarthFaultLoop);
  const rcdTrip = toStr(cert.meiwcRcdTripTime);
  const rcdTBOk = !!a.meiwcRcdTestButtonOk;
  const afddTBOk = !!a.meiwcAfddTestButtonOk;
  const spdOk = !!a.meiwcSpdFunctionalityOk;

  // Part 5
  const bsDate = toStr(cert.bsEdition || a.meiwcBsDate);

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@page { margin: 0; size: A4; }
* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: Arial, Helvetica, sans-serif; font-size: 8pt; color: #000; line-height: 1.3; background: #fff; padding: 5mm 8mm; }
table.form { width: 100%; border-collapse: collapse; }
table.form td { border: 1px solid #000; padding: 2px 5px; font-size: 8pt; vertical-align: top; }
.hdr { background: #f5f5f5; font-weight: bold; font-size: 10pt; padding: 4px 6px; }
.title { text-align: center; font-size: 12pt; font-weight: bold; text-transform: uppercase; padding: 6px 5px 2px; border: 1px solid #000; border-bottom: none; position: relative; }
.subtitle { text-align: center; font-size: 8pt; padding: 0 5px 2px; border-left: 1px solid #000; border-right: 1px solid #000; }
.usage { text-align: center; font-size: 7.5pt; font-style: italic; padding: 0 5px 4px; border-left: 1px solid #000; border-right: 1px solid #000; border-bottom: 1px solid #000; }
.cert-no { position: absolute; top: 6px; right: 10px; font-size: 8pt; font-weight: normal; }
.dots { border-bottom: 1px dotted #000; display: inline-block; min-width: 80px; }
.dots-w { border-bottom: 1px dotted #000; display: inline-block; min-width: 140px; }
.cb { font-size: 10pt; vertical-align: middle; }
.reg { font-weight: normal; font-size: 7pt; }
.note { font-size: 7pt; font-style: italic; }
.row { padding: 1px 0; }
.indent { padding-left: 14px; }
.sig-tbl { width: 100%; border-collapse: collapse; }
.sig-tbl td { border: 1px solid #000; padding: 2px 5px; font-size: 8pt; vertical-align: top; height: 18px; }
.footer { text-align: center; font-size: 6pt; color: #888; margin-top: 6px; }
</style></head><body>

<div class="title">MINOR ELECTRICAL INSTALLATION WORKS CERTIFICATE<span class="cert-no">Certificate No.: ${fld(certNo)}</span></div>
<div class="subtitle">(REQUIREMENTS FOR ELECTRICAL INSTALLATIONS &mdash; BS 7671)</div>
<div class="usage">To be used only for minor electrical work which does not include the provision of a new circuit</div>

<table class="form">
<!-- PART 1 -->
<tr><td colspan="4" class="hdr">PART 1: Description of the minor works</td></tr>
<tr><td colspan="3">1. &nbsp;Details of the Client: ${fld(clientDetails)}</td><td>Date minor works completed: ${fld(dateCompleted)}</td></tr>
<tr><td colspan="4">2. &nbsp;Installation location/address: ${fld(installAddr)}</td></tr>
<tr><td colspan="4">3. &nbsp;Description of the minor works: ${fld(descWork)}</td></tr>
<tr><td colspan="4">4. &nbsp;Details of any departures from BS 7671:2018 as amended to ${fld(bsDate)} (date) for the circuit altered or extended <span class="reg">(Regulations 120.3, 133.1.3 and 133.5)</span>.<br>
<span class="indent">Details of permitted exceptions <span class="reg">(Regulation 411.3.3)</span>. Where applicable, a suitable risk assessment(s) must be attached to this Certificate.</span><br>
<span class="indent">${fld(departures)} &nbsp;&nbsp; Risk assessment attached <span class="cb">${chk(riskAssessAttached)}</span></span></td></tr>
<tr><td colspan="4">5. &nbsp;Comments on (including any defects observed in) the existing installation <span class="reg">(Regulation 644.1.2)</span>:<br><span class="indent">${fld(existingComments)}</span></td></tr>

<!-- PART 2 -->
<tr><td colspan="4" class="hdr">PART 2: Presence and adequacy of installation earthing and bonding arrangements <span class="reg">(Regulation 132.16)</span></td></tr>
<tr><td colspan="4">1. &nbsp;System earthing arrangement: &nbsp; TN-S <span class="cb">${chk(isTNS)}</span> &nbsp;&nbsp; TN-C-S <span class="cb">${chk(isTNCS)}</span> &nbsp;&nbsp; TT <span class="cb">${chk(isTT)}</span></td></tr>
<tr><td colspan="4">2. &nbsp;Earth fault loop impedance at distribution board (Z<sub>db</sub>) supplying the final circuit: ${fld(zdb ? zdb + ' \u03A9' : '')}</td></tr>
<tr><td colspan="4">3. &nbsp;Presence of adequate main protective conductors:<br>
<span class="indent">Earthing conductor <span class="cb">${chk(earthCond)}</span></span><br>
<span class="indent">Main protective bonding conductor(s) to: &nbsp; Water <span class="cb">${chk(!!cert.waterBonded)}</span> &nbsp; Gas <span class="cb">${chk(!!cert.gasBonded)}</span> &nbsp; Oil <span class="cb">${chk(!!cert.oilBonded)}</span> &nbsp; Structural steel <span class="cb">${chk(!!cert.structuralSteelBonded)}</span> &nbsp; Other <span class="cb">${chk(!!cert.otherBonding)}</span> ${cert.otherBonding ? fld(esc(cert.otherBonding)) : ''}</span></td></tr>

<!-- PART 3 -->
<tr><td colspan="4" class="hdr">PART 3: Circuit details</td></tr>
<tr><td colspan="2">DB Reference No.: ${fld(dbRef)}</td><td colspan="2">DB Location and type: ${fld(dbLoc)}</td></tr>
<tr><td>Circuit No.: ${fld(circNo)}</td><td>Circuit description: ${fld(circDesc)}</td><td colspan="2">Installation reference method: ${fld(refMeth)}</td></tr>
<tr><td colspan="4">Number &amp; size of conductors: &nbsp; Live ${fld(liveMm)} mm&sup2; &nbsp;&nbsp; cpc ${fld(cpcMm)} mm&sup2;</td></tr>
<tr><td colspan="4">Circuit overcurrent protective device: &nbsp; BS (EN) ${fld(ocpdBs)} &nbsp; Type ${fld(ocpdType)} &nbsp; Rating ${fld(ocpdRating)} A</td></tr>
<tr><td colspan="4">RCD: &nbsp; BS (EN) ${fld(rcdBs)} &nbsp; Type ${fld(rcdType)} &nbsp; Rating ${fld(rcdRat)} A &nbsp;&nbsp; Rated residual operating current (I<sub>&Delta;n</sub>) ${fld(rcdIdn)} mA</td></tr>
<tr><td colspan="4">AFDD: &nbsp; BS (EN) ${fld(afddBs)} &nbsp; Rating ${fld(afddRat)} A</td></tr>
<tr><td colspan="4">SPD: &nbsp; BS (EN) ${fld(spdBs)} &nbsp; Type ${fld(spdType)}</td></tr>

<!-- PART 4 -->
<tr><td colspan="4" class="hdr">PART 4: Test results for the altered or extended circuit <span class="reg">(where relevant and practicable)</span></td></tr>
<tr><td colspan="4">Protective conductor continuity: &nbsp; (R<sub>1</sub>+R<sub>2</sub>) ${fld(r1r2 ? r1r2 + ' \u03A9' : '')} &nbsp; or &nbsp; R<sub>2</sub> ${fld(r2Only ? r2Only + ' \u03A9' : '')}</td></tr>
<tr><td colspan="4">Continuity of ring final circuit conductors: &nbsp; L/L ${fld(ringL ? ringL + ' \u03A9' : '')} &nbsp; N/N ${fld(ringN ? ringN + ' \u03A9' : '')} &nbsp; cpc/cpc ${fld(ringCpc ? ringCpc + ' \u03A9' : '')}</td></tr>
<tr><td colspan="4">Insulation resistance: &nbsp; Test voltage ${fld(insTV ? insTV + ' V' : '')} &nbsp;&nbsp; Live &ndash; Live ${fld(insLL ? insLL + ' M\u03A9' : '')} &nbsp;&nbsp; Live &ndash; Earth ${fld(insLE ? insLE + ' M\u03A9' : '')}</td></tr>
<tr><td colspan="2">Polarity satisfactory: <span class="cb">${chk(polSat)}</span></td><td colspan="2">Maximum measured earth fault loop impedance: Z<sub>s</sub> ${fld(zsVal ? zsVal + ' \u03A9' : '')}</td></tr>
<tr><td colspan="3">RCD disconnection time at rated residual operating current (I<sub>&Delta;n</sub>) ${fld(rcdTrip ? rcdTrip + ' ms' : '')}</td><td>Satisfactory test button operation: <span class="cb">${chk(rcdTBOk)}</span></td></tr>
<tr><td colspan="3">AFDD satisfactory test button operation: <span class="cb">${chk(afddTBOk)}</span></td><td><span class="note">NOTE: Not all AFDDs have a test button</span></td></tr>
<tr><td colspan="3">SPD functionality confirmed: <span class="cb">${chk(spdOk)}</span></td><td><span class="note">NOTE: Not all SPDs have visible functionality indication</span></td></tr>

<!-- PART 5 -->
<tr><td colspan="4" class="hdr">PART 5: Declaration</td></tr>
<tr><td colspan="4" style="padding:4px 5px;font-size:7.5pt;line-height:1.4;">I certify that the work covered by this certificate does not impair the safety of the existing installation and the work has been designed, constructed, inspected and tested in accordance with BS 7671:2018 amended to ${fld(bsDate)} (date) and that to the best of my knowledge and belief, at the time of my inspection, complied with BS 7671 except as detailed in Part 1 above.</td></tr>
</table>

<table class="sig-tbl">
<tr><td style="width:50%;">Name: ${fld(toStr(cert.inspectorName))}</td><td>For and on behalf of: ${fld(toStr(cert.contractorName))}</td></tr>
<tr><td>Address: ${fld(toStr(cert.contractorAddress))}</td><td>Signature: ${cert.signatures?.installer || cert.signatures?.inspector ? sigImg(cert, cert.signatures?.installer ? 'installer' : 'inspector') : '<span class="dots-w">&nbsp;</span>'}</td></tr>
<tr><td><span class="dots-w">&nbsp;</span></td><td>Position: ${fld(toStr(cert.inspectorPosition))}</td></tr>
<tr><td>&nbsp;</td><td>Date: ${fld(formatDate(cert.inspectorSignatureDate))}</td></tr>
</table>

<div class="footer">Generated by TradePals</div>

</body></html>`;
}

export async function generateMEIWCPdf(certificate: EICRCertificate): Promise<string> {
  if (!Print) throw new Error('expo-print is not available');
  const html = buildMEIWCHtml(certificate);
  const { uri } = await Print.printToFileAsync({ html, base64: false });
  return uri;
}

// ── Dispatcher ──────────────────────────────────────────────────────

export async function generateCertificatePdf(certificate: EICRCertificate): Promise<string> {
  const type = certificate.certificateType ?? 'eicr';
  if (type === 'eic') return generateEICPdf(certificate);
  if (type === 'meiwc') return generateMEIWCPdf(certificate);
  return generateEICRPdf(certificate);
}

/**
 * SPT-246 - return the cert HTML directly so callers can render it in
 * an in-app WebView (the Review tab on the cert section hub) instead
 * of going through the native print sheet. Same HTML the PDF export
 * uses, so what the electrician previews is byte-for-byte what the
 * customer / regulator receives. Mirrors buildInvoicePreviewHtml from
 * invoice-pdf.ts (SPT-234 pattern).
 *
 * SPT-246 follow-up - injects a stylesheet that highlights every
 * `.filled` span (every value that came back from val() / fld() with
 * content) with a subtle blue background. Gives the electrician an
 * at-a-glance visual of how much of the cert is complete. Highlight
 * is preview-only - the PDF export uses the unstyled base HTML so
 * the customer / regulator sees a clean document.
 */
export function buildCertificatePreviewHtml(certificate: EICRCertificate): string {
  const type = certificate.certificateType ?? 'eicr';
  const baseHtml = type === 'eic'
    ? buildEICHtml(certificate)
    : type === 'meiwc'
    ? buildMEIWCHtml(certificate)
    : buildEICRHtml(certificate);
  const highlightStyle = `
    <style>
      /* SPT-246 follow-up - highlight filled values in the in-app
         preview so completion progress is visible at a glance.
         iOS blue at 10% alpha, soft rounded corners, small inline
         padding so the highlight reads as a discrete "filled" chip. */
      .filled {
        background: rgba(0, 122, 255, 0.10);
        border-radius: 3px;
        padding: 0 4px;
        box-decoration-break: clone;
        -webkit-box-decoration-break: clone;
      }
    </style>
  `;
  // Inject the style tag just before </head> so it inherits everything
  // already in the document's stylesheet but takes precedence over it.
  return baseHtml.replace('</head>', `${highlightStyle}</head>`);
}

export async function shareCertificatePdf(certificate: EICRCertificate): Promise<void> {
  const uri = await generateCertificatePdf(certificate);
  if (Sharing && await Sharing.isAvailableAsync()) {
    const typeLabel = (certificate.certificateType ?? 'eicr').toUpperCase();
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: `Share ${typeLabel} Certificate`,
      UTI: 'com.adobe.pdf',
    });
  } else {
    throw new Error('Sharing is not available on this device');
  }
}
