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

function val(v: string | number | boolean | undefined | null, suffix: string = ''): string {
  if (v === undefined || v === null || v === '') return '';
  return esc(String(v)) + suffix;
}

// ── System type checkboxes ───────────────────────────────────────────

function buildSystemTypeCheckboxes(supplyType?: string): string {
  const types = ['TN-S', 'TN-C-S', 'TT', 'TN-C', 'IT'];
  const normalised = (supplyType || '').toUpperCase().replace(/[^A-Z-]/g, '');
  return types.map(t => {
    const checked = normalised.includes(t.replace(/-/g, ''));
    return `<span class="checkbox">${checked ? '\u2611' : '\u2610'} ${t}</span>`;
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
  const overallColor = cert.overallCondition === 'satisfactory' ? '#2E7D32' : '#CC0000';
  const overallLabel = cert.overallCondition === 'satisfactory' ? 'SATISFACTORY' : 'UNSATISFACTORY';
  const overallBg = cert.overallCondition === 'satisfactory' ? '#E8F5E9' : '#FFE5E5';
  const certNum = cert.certificateNumber || `CERT-${new Date(cert.createdAt).getFullYear()}-${cert.id?.slice(-6)?.toUpperCase() || '000000'}`;
  const inspectionDate = formatDate(cert.dateOfInspection);
  const nextDate = formatDate(cert.dateOfNextInspection);

  // Count schedule issues
  const scheduleIssues = Object.values(cert.inspectionOutcomes || {}).filter(v => v !== '\u2713').length;

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    font-family: -apple-system, 'Helvetica Neue', Arial, sans-serif;
    font-size: 10px;
    color: #333;
    line-height: 1.4;
    padding: 16px;
  }

  /* Blue section headers */
  .section-header {
    background: #1B4B8A;
    color: white;
    padding: 6px 10px;
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    margin-top: 12px;
    margin-bottom: 0;
  }
  .section-header:first-child { margin-top: 0; }

  /* Form table layout */
  .form-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 0;
  }
  .form-table td, .form-table th {
    border: 1px solid #C0C0C0;
    padding: 3px 6px;
    font-size: 10px;
    vertical-align: top;
  }
  .form-table .label-cell {
    background: #E8EEF4;
    font-weight: 600;
    color: #333;
    width: 180px;
    min-width: 140px;
  }
  .form-table .value-cell {
    background: white;
  }
  .form-table .half { width: 50%; }

  /* Cover page */
  .cover {
    text-align: center;
    padding: 30px 20px;
    page-break-after: always;
  }
  .cover-header {
    background: #1B4B8A;
    color: white;
    padding: 20px;
    margin: 0 -16px;
  }
  .cover-header h1 {
    font-size: 22px;
    margin-bottom: 4px;
    letter-spacing: 1px;
  }
  .cover-header p {
    font-size: 11px;
    opacity: 0.9;
  }
  .cover-details {
    margin-top: 24px;
    text-align: left;
  }
  .cover-details .form-table .label-cell {
    width: 200px;
  }
  .condition-badge {
    display: inline-block;
    padding: 8px 24px;
    font-size: 16px;
    font-weight: 700;
    border-radius: 6px;
    margin-top: 20px;
    color: ${overallColor};
    background: ${overallBg};
    border: 2px solid ${overallColor};
  }

  /* Checkbox style for system type */
  .checkbox {
    font-size: 12px;
    margin-right: 12px;
    white-space: nowrap;
  }

  /* Outcome badges */
  .outcome-badge {
    display: inline-block;
    padding: 1px 6px;
    border-radius: 3px;
    font-size: 9px;
    font-weight: 700;
    text-align: center;
    min-width: 28px;
  }

  /* Schedule table */
  .schedule-section-header {
    background: #1B4B8A !important;
    color: white !important;
    font-weight: 700;
    font-size: 10px;
    padding: 4px 6px !important;
  }
  .schedule-id {
    width: 40px;
    text-align: center;
    font-weight: 600;
  }
  .schedule-desc {
    font-size: 9px;
  }
  .schedule-outcome {
    width: 50px;
    text-align: center;
  }

  /* Circuit table */
  .circuit-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 8px;
  }
  .circuit-table th {
    background: #1B4B8A;
    color: white;
    border: 1px solid #C0C0C0;
    padding: 3px 2px;
    font-size: 7px;
    text-align: center;
    font-weight: 700;
  }
  .circuit-table td {
    border: 1px solid #C0C0C0;
    padding: 2px 3px;
    text-align: center;
    font-size: 8px;
  }

  /* Observations table */
  .obs-table {
    width: 100%;
    border-collapse: collapse;
  }
  .obs-table th {
    background: #E8EEF4;
    border: 1px solid #C0C0C0;
    padding: 4px 6px;
    font-size: 9px;
    text-align: left;
    font-weight: 700;
  }
  .obs-table td {
    border: 1px solid #C0C0C0;
    padding: 3px 6px;
    font-size: 9px;
  }

  /* Declaration */
  .declaration-text {
    font-size: 9px;
    line-height: 1.5;
    margin: 8px 0;
    padding: 8px;
    border: 1px solid #C0C0C0;
    background: #FAFAFA;
  }
  .sig-table {
    width: 100%;
    border-collapse: collapse;
  }
  .sig-table td {
    border: 1px solid #C0C0C0;
    padding: 4px 8px;
    font-size: 10px;
  }
  .sig-table .label-cell {
    background: #E8EEF4;
    font-weight: 600;
    width: 120px;
  }

  /* Page breaks */
  .page-break { page-break-before: always; }

  /* Footer */
  .footer {
    text-align: center;
    margin-top: 16px;
    padding-top: 8px;
    border-top: 1px solid #ddd;
    font-size: 8px;
    color: #999;
  }

  /* Bonding list */
  .bonding-item { margin-right: 16px; font-size: 10px; }
</style>
</head>
<body>

<!-- ═══════════════════════════════════════════════════════════════════ -->
<!-- PAGE 1: COVER -->
<!-- ═══════════════════════════════════════════════════════════════════ -->

<div class="cover">
  <div class="cover-header">
    <h1>ELECTRICAL INSTALLATION CONDITION REPORT</h1>
    <p>In accordance with BS 7671 \u2014 Requirements for Electrical Installations (IET Wiring Regulations, 18th Edition)</p>
  </div>

  <div class="cover-details">
    <table class="form-table">
      <tr>
        <td class="label-cell">Certificate Number</td>
        <td class="value-cell"><strong>${esc(certNum)}</strong></td>
      </tr>
      <tr>
        <td class="label-cell">Contractor</td>
        <td class="value-cell">${esc(cert.contractorName)}</td>
      </tr>
      <tr>
        <td class="label-cell">Installation Address</td>
        <td class="value-cell">${esc(cert.installationAddress)}</td>
      </tr>
      <tr>
        <td class="label-cell">Description of Premises</td>
        <td class="value-cell">${esc(cert.installationDescription)}</td>
      </tr>
      <tr>
        <td class="label-cell">Date of Inspection</td>
        <td class="value-cell">${inspectionDate}</td>
      </tr>
      <tr>
        <td class="label-cell">Date of Next Inspection</td>
        <td class="value-cell">${nextDate}</td>
      </tr>
      <tr>
        <td class="label-cell">Reason for Inspection</td>
        <td class="value-cell">${esc(cert.reasonForInspection)}</td>
      </tr>
    </table>
  </div>

  <div class="condition-badge">${overallLabel}</div>
</div>

<!-- ═══════════════════════════════════════════════════════════════════ -->
<!-- PAGE 2: REPORT DETAILS -->
<!-- ═══════════════════════════════════════════════════════════════════ -->

<!-- Contractor -->
<div class="section-header">Details of the Contractor</div>
<table class="form-table">
  <tr>
    <td class="label-cell">Trading Title</td>
    <td class="value-cell">${esc(cert.contractorName)}</td>
    <td class="label-cell">Registration No.</td>
    <td class="value-cell">${esc(cert.contractorRegistration)}</td>
  </tr>
  <tr>
    <td class="label-cell">Address</td>
    <td class="value-cell" colspan="3">${esc(cert.contractorAddress)}</td>
  </tr>
  <tr>
    <td class="label-cell">Telephone</td>
    <td class="value-cell">${esc(cert.contractorPhone)}</td>
    <td class="label-cell">Email</td>
    <td class="value-cell">${esc(cert.contractorEmail)}</td>
  </tr>
</table>

<!-- Client -->
<div class="section-header">Details of the Client</div>
<table class="form-table">
  <tr>
    <td class="label-cell">Name</td>
    <td class="value-cell" colspan="3">${esc(cert.clientName)}</td>
  </tr>
  <tr>
    <td class="label-cell">Address</td>
    <td class="value-cell" colspan="3">${esc(cert.clientAddress)}</td>
  </tr>
  <tr>
    <td class="label-cell">Telephone</td>
    <td class="value-cell">${esc(cert.clientPhone)}</td>
    <td class="label-cell">Email</td>
    <td class="value-cell">${esc(cert.clientEmail)}</td>
  </tr>
</table>

<!-- Installation Details -->
<div class="section-header">Details of the Installation</div>
<table class="form-table">
  <tr>
    <td class="label-cell">Address</td>
    <td class="value-cell" colspan="3">${esc(cert.installationAddress)}</td>
  </tr>
  <tr>
    <td class="label-cell">Description of Premises</td>
    <td class="value-cell">${esc(cert.installationDescription)}</td>
    <td class="label-cell">Occupier</td>
    <td class="value-cell">${esc(cert.installationOccupier)}</td>
  </tr>
  <tr>
    <td class="label-cell">Date of Inspection</td>
    <td class="value-cell">${inspectionDate}</td>
    <td class="label-cell">Reason</td>
    <td class="value-cell">${esc(cert.reasonForInspection)}</td>
  </tr>
  <tr>
    <td class="label-cell">Date of Next Inspection</td>
    <td class="value-cell" colspan="3">${nextDate}</td>
  </tr>
</table>

<!-- Extent & Limitations -->
<div class="section-header">Extent and Limitations</div>
<table class="form-table">
  <tr>
    <td class="label-cell">Extent of Installation</td>
    <td class="value-cell" colspan="3">${esc(cert.extentOfInstallation) || 'The whole of the installation'}</td>
  </tr>
  <tr>
    <td class="label-cell">Agreed Limitations</td>
    <td class="value-cell" colspan="3">${esc(cert.agreedLimitations)}</td>
  </tr>
  <tr>
    <td class="label-cell">Operational Limitations</td>
    <td class="value-cell" colspan="3">${esc(cert.operationalLimitations)}</td>
  </tr>
</table>

<!-- Installation History -->
<div class="section-header">Installation History</div>
<table class="form-table">
  <tr>
    <td class="label-cell">Est. Age of Wiring</td>
    <td class="value-cell">${esc(cert.estimatedAgeOfWiring)}</td>
    <td class="label-cell">Evidence of Alterations</td>
    <td class="value-cell">${cert.evidenceOfAlterations === true ? 'Yes' : cert.evidenceOfAlterations === false ? 'No' : ''}</td>
  </tr>
  <tr>
    <td class="label-cell">Age of Alterations</td>
    <td class="value-cell">${esc(cert.alterationsAge)}</td>
    <td class="label-cell">Date of Last Inspection</td>
    <td class="value-cell">${formatDate(cert.dateOfLastInspection)}</td>
  </tr>
  <tr>
    <td class="label-cell">Previous Cert. No.</td>
    <td class="value-cell">${esc(cert.previousCertificateNumber)}</td>
    <td class="label-cell">Records Available</td>
    <td class="value-cell">${cert.installationRecordsAvailable === true ? 'Yes' : cert.installationRecordsAvailable === false ? 'No' : ''}${cert.recordsHeldBy ? ' \u2014 held by ' + esc(cert.recordsHeldBy) : ''}</td>
  </tr>
</table>

<!-- Supply Characteristics -->
<div class="section-header">Supply Characteristics and Earthing Arrangements</div>
<table class="form-table">
  <tr>
    <td class="label-cell">System Type</td>
    <td class="value-cell" colspan="3">${buildSystemTypeCheckboxes(cert.supplyType)}</td>
  </tr>
  <tr>
    <td class="label-cell">Nominal Voltage (V)</td>
    <td class="value-cell">${val(cert.supplyVoltage)}</td>
    <td class="label-cell">Nominal Frequency (Hz)</td>
    <td class="value-cell">${val(cert.supplyFrequency)}</td>
  </tr>
  <tr>
    <td class="label-cell">No. of Phases</td>
    <td class="value-cell">${val(cert.supplyPhases)}</td>
    <td class="label-cell">Protective Device</td>
    <td class="value-cell">${esc(cert.supplyProtectiveDevice)}</td>
  </tr>
  <tr>
    <td class="label-cell">Nominal Current (A)</td>
    <td class="value-cell">${val(cert.supplyNominalCurrent)}</td>
    <td class="label-cell">Means of Earthing</td>
    <td class="value-cell">${esc(cert.meansOfEarthing) || esc(cert.earthingType)}</td>
  </tr>
  <tr>
    <td class="label-cell">Ze (\u03A9)</td>
    <td class="value-cell">${val(cert.externalLoopImpedance)}</td>
    <td class="label-cell">Ipf (kA)</td>
    <td class="value-cell">${val(cert.prospectiveFaultCurrent)}</td>
  </tr>
  <tr>
    <td class="label-cell">Maximum Demand</td>
    <td class="value-cell">${esc(cert.maximumDemand)}</td>
    <td class="label-cell">Method of Fault Protection</td>
    <td class="value-cell">${esc(cert.methodOfFaultProtection)}</td>
  </tr>
</table>

<!-- Earthing & Bonding -->
<div class="section-header">Earthing and Bonding</div>
<table class="form-table">
  <tr>
    <td class="label-cell">Earthing Conductor</td>
    <td class="value-cell">Material: ${esc(cert.earthingConductorMaterial) || esc(cert.mainEarthConductorSize) || '-'}</td>
    <td class="label-cell">CSA</td>
    <td class="value-cell">${esc(cert.earthingConductorCsa) || esc(cert.mainEarthConductorSize) || '-'}</td>
  </tr>
  <tr>
    <td class="label-cell">Bonding Conductor</td>
    <td class="value-cell">Material: ${esc(cert.bondingConductorMaterial) || '-'}</td>
    <td class="label-cell">CSA</td>
    <td class="value-cell">${esc(cert.bondingConductorCsa) || esc(cert.mainBondingConductorSize) || '-'}</td>
  </tr>
  <tr>
    <td class="label-cell">Services Bonded</td>
    <td class="value-cell" colspan="3">
      <span class="bonding-item">Water: ${cert.waterBonded ? '\u2713' : '\u2717'}</span>
      <span class="bonding-item">Gas: ${cert.gasBonded ? '\u2713' : '\u2717'}</span>
      <span class="bonding-item">Oil: ${cert.oilBonded ? '\u2713' : '\u2717'}</span>
      <span class="bonding-item">Structural Steel: ${cert.structuralSteelBonded ? '\u2713' : '\u2717'}</span>
      <span class="bonding-item">Lightning Protection: ${cert.lightningProtectionBonded ? '\u2713' : '\u2717'}</span>
      ${cert.otherBonding || cert.additionalBondingOtherServices ? `<span class="bonding-item">Other: ${esc(cert.additionalBondingOtherServices || cert.otherBonding)}</span>` : ''}
    </td>
  </tr>
</table>

<!-- Main Switch -->
<div class="section-header">Main Switch / Switch-Fuse / Circuit Breaker / RCD</div>
<table class="form-table">
  <tr>
    <td class="label-cell">Location</td>
    <td class="value-cell">${esc(cert.mainSwitchLocation) || esc(cert.consumerUnitLocation)}</td>
    <td class="label-cell">BS/EN Standard</td>
    <td class="value-cell">${esc(cert.mainSwitchBsStandard)}</td>
  </tr>
  <tr>
    <td class="label-cell">No. of Poles</td>
    <td class="value-cell">${val(cert.mainSwitchNumberOfPoles)}</td>
    <td class="label-cell">Rated Current (A)</td>
    <td class="value-cell">${val(cert.mainSwitchRatedCurrent)}</td>
  </tr>
  <tr>
    <td class="label-cell">Rated Voltage (V)</td>
    <td class="value-cell">${val(cert.mainSwitchRatedVoltage)}</td>
    <td class="label-cell">Fuse Rating (A)</td>
    <td class="value-cell">${val(cert.mainSwitchFuseRating)}</td>
  </tr>
  <tr>
    <td class="label-cell">Supply Conductor Material</td>
    <td class="value-cell">${esc(cert.mainSwitchConductorMaterial)}</td>
    <td class="label-cell">Supply Conductor CSA</td>
    <td class="value-cell">${esc(cert.mainSwitchConductorCsa)}</td>
  </tr>
</table>

<!-- Front End RCD -->
${cert.frontEndRcdPresent !== undefined ? `
<div class="section-header">Front End RCD</div>
<table class="form-table">
  <tr>
    <td class="label-cell">RCD Present</td>
    <td class="value-cell">${cert.frontEndRcdPresent ? 'Yes' : 'No'}</td>
    <td class="label-cell">Type</td>
    <td class="value-cell">${esc(cert.frontEndRcdType)}</td>
  </tr>
  <tr>
    <td class="label-cell">Rated Current (mA)</td>
    <td class="value-cell">${val(cert.frontEndRcdRatedCurrent)}</td>
    <td class="label-cell">Operating Time (ms)</td>
    <td class="value-cell">${val(cert.frontEndRcdOperatingTime)}</td>
  </tr>
  <tr>
    <td class="label-cell">S-Type (Time Delayed)</td>
    <td class="value-cell">${cert.frontEndRcdSType ? 'Yes' : 'No'}</td>
    <td class="label-cell"></td>
    <td class="value-cell"></td>
  </tr>
</table>
` : ''}

<!-- Consumer Unit -->
<div class="section-header">Consumer Unit / Distribution Board</div>
<table class="form-table">
  <tr>
    <td class="label-cell">Location</td>
    <td class="value-cell">${esc(cert.consumerUnitLocation)}</td>
    <td class="label-cell">Type</td>
    <td class="value-cell">${esc(cert.consumerUnitType)}</td>
  </tr>
  <tr>
    <td class="label-cell">Condition</td>
    <td class="value-cell" colspan="3">${esc(cert.consumerUnitCondition)}</td>
  </tr>
</table>

<!-- Confirmation -->
<div class="section-header">Confirmations</div>
<table class="form-table">
  <tr>
    <td class="label-cell">Supply Polarity Confirmed</td>
    <td class="value-cell">${cert.supplyPolarityConfirmed ? 'Yes' : cert.supplyPolarityConfirmed === false ? 'No' : ''}</td>
    <td class="label-cell">Phase Sequence Confirmed</td>
    <td class="value-cell">${cert.phaseSequenceConfirmed ? 'Yes' : cert.phaseSequenceConfirmed === false ? 'No' : (cert.supplyPhases === 1 ? 'N/A (single phase)' : '')}</td>
  </tr>
</table>

<!-- ═══════════════════════════════════════════════════════════════════ -->
<!-- PAGE 3: DECLARATION + OBSERVATIONS -->
<!-- ═══════════════════════════════════════════════════════════════════ -->

<div class="page-break"></div>

<div class="section-header">Declaration</div>
<div class="declaration-text">
  I/We being the person(s) responsible for the inspection of the electrical installation as indicated by my/our signatures below,
  confirm that the information in this report, including the observations and the attached schedules, provides an accurate assessment
  of the condition of the electrical installation taking into account the stated extent and limitations, in accordance with BS 7671.
</div>

<table class="sig-table">
  <tr>
    <td class="label-cell">Inspector</td>
    <td>${esc(cert.inspectorName) || esc(cert.contractorName)}</td>
    <td class="label-cell">Position</td>
    <td>${esc(cert.inspectorPosition) || 'Qualified Supervisor'}</td>
  </tr>
  <tr>
    <td class="label-cell">Signature</td>
    <td style="height:30px;"></td>
    <td class="label-cell">Date</td>
    <td>${formatDate(cert.inspectorSignatureDate) || inspectionDate}</td>
  </tr>
  <tr>
    <td class="label-cell">Authoriser</td>
    <td>${esc(cert.authoriserName) || esc(cert.inspectorName) || esc(cert.contractorName)}</td>
    <td class="label-cell">Position</td>
    <td>${esc(cert.authoriserPosition) || esc(cert.inspectorPosition) || 'Qualified Supervisor'}</td>
  </tr>
  <tr>
    <td class="label-cell">Signature</td>
    <td style="height:30px;"></td>
    <td class="label-cell">Date</td>
    <td>${formatDate(cert.authoriserSignatureDate) || formatDate(cert.inspectorSignatureDate) || inspectionDate}</td>
  </tr>
</table>

<!-- Observations -->
<div class="section-header" style="margin-top:16px;">Observations and Recommendations</div>
<table class="obs-table">
  <thead>
    <tr>
      <th style="width:30px;">No.</th>
      <th>Observation / Recommendation</th>
      <th style="width:80px;">Location</th>
      <th style="width:35px;">Code</th>
      <th>Remedial Action</th>
    </tr>
  </thead>
  <tbody>
    ${buildObservationRows(cert.observations)}
  </tbody>
</table>

<!-- Overall Assessment -->
<div class="section-header" style="margin-top:16px;">Overall Assessment of the Installation</div>
<table class="form-table">
  <tr>
    <td class="label-cell">Overall Condition</td>
    <td class="value-cell" style="text-align:center;">
      <strong style="color:${overallColor};font-size:13px;">${overallLabel}</strong>
    </td>
  </tr>
  ${cert.overallComments ? `<tr><td class="label-cell">Comments</td><td class="value-cell">${esc(cert.overallComments)}</td></tr>` : ''}
</table>

<!-- ═══════════════════════════════════════════════════════════════════ -->
<!-- PAGE 4-5: INSPECTION SCHEDULE -->
<!-- ═══════════════════════════════════════════════════════════════════ -->

<div class="page-break"></div>

<div class="section-header">Schedule of Inspection${scheduleIssues > 0 ? ` \u2014 ${scheduleIssues} item${scheduleIssues === 1 ? '' : 's'} flagged` : ''}</div>
<table class="form-table">
  <thead>
    <tr>
      <th style="background:#E8EEF4;font-weight:700;width:40px;text-align:center;">Item</th>
      <th style="background:#E8EEF4;font-weight:700;">Description</th>
      <th style="background:#E8EEF4;font-weight:700;width:50px;text-align:center;">Outcome</th>
    </tr>
  </thead>
  <tbody>
    ${buildInspectionScheduleHtml(cert)}
  </tbody>
</table>

<!-- ═══════════════════════════════════════════════════════════════════ -->
<!-- PAGE 6: CIRCUIT SCHEDULE -->
<!-- ═══════════════════════════════════════════════════════════════════ -->

<div class="page-break"></div>

<div class="section-header">Schedule of Circuit Details and Test Results</div>
<table class="circuit-table">
  <thead>
    <tr>
      <th>No.</th>
      <th>Designation</th>
      <th>Wiring</th>
      <th>Ref</th>
      <th>Device</th>
      <th>Rating</th>
      <th>RCD</th>
      <th>Live CSA</th>
      <th>CPC</th>
      <th>IR L-N</th>
      <th>IR L-PE</th>
      <th>IR N-PE</th>
      <th>R1+R2</th>
      <th>R2</th>
      <th>Zs</th>
      <th>Pol.</th>
      <th>Code</th>
    </tr>
  </thead>
  <tbody>
    ${buildCircuitScheduleHtml(cert)}
  </tbody>
</table>

<div class="footer">
  Generated by QuotePilot &mdash; ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}
</div>

</body>
</html>`;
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
  const bodyLabel = cert.certificationBody ? `<div style="text-align:right;color:#666;font-size:11px;">${esc(cert.certificationBody)}</div>` : '';
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    body { font-family: Arial, sans-serif; font-size: 12px; margin: 20px; color: #333; }
    h1 { font-size: 18px; text-align: center; margin-bottom: 4px; }
    h2 { font-size: 14px; margin-top: 16px; border-bottom: 1px solid #ccc; padding-bottom: 4px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
    td, th { border: 1px solid #ccc; padding: 6px 8px; text-align: left; }
    th { background: #f5f5f5; font-weight: 600; }
    .sig-row { display: flex; gap: 20px; margin-top: 20px; }
    .sig-block { flex: 1; border-top: 1px solid #333; padding-top: 8px; }
  </style></head><body>
  ${bodyLabel}
  <h1>Electrical Installation Certificate</h1>
  <p style="text-align:center;color:#666;">BS 7671 — ${esc(cert.bsEdition) || '18th Edition'}</p>

  <h2>Contractor</h2>
  <table><tr><td><strong>${esc(cert.contractorName)}</strong></td><td>${esc(cert.contractorAddress)}</td></tr>
  <tr><td>${esc(cert.contractorPhone)}</td><td>${esc(cert.contractorEmail)}</td></tr>
  <tr><td colspan="2">Registration: ${esc(cert.contractorRegistration)}</td></tr></table>

  <h2>Client</h2>
  <table><tr><td><strong>${esc(cert.clientName)}</strong></td><td>${esc(cert.clientAddress)}</td></tr></table>

  <h2>Installation</h2>
  <table><tr><td><strong>Address:</strong> ${esc(cert.installationAddress)}</td></tr>
  <tr><td><strong>Description:</strong> ${esc(cert.installationDescription)}</td></tr>
  <tr><td><strong>Date:</strong> ${esc(cert.dateOfInspection)}</td></tr></table>

  <h2>Supply Characteristics</h2>
  <table><tr><td>Type: ${esc(cert.supplyType)}</td><td>Voltage: ${cert.supplyVoltage ?? ''}V</td><td>Phases: ${cert.supplyPhases ?? ''}</td></tr>
  <tr><td>Ze: ${cert.externalLoopImpedance ?? ''}\u03A9</td><td>Ipf: ${cert.prospectiveFaultCurrent ?? ''}kA</td><td>Earthing: ${esc(cert.earthingType)}</td></tr></table>

  <h2>Declaration</h2>
  <div class="sig-row">
    <div class="sig-block"><strong>Designer:</strong> ${esc(cert.designerName)}<br>Position: ${esc(cert.designerPosition)}<br>Date: ${esc(cert.designerSignatureDate)}</div>
    <div class="sig-block"><strong>Installer:</strong> ${esc(cert.installerName)}<br>Position: ${esc(cert.installerPosition)}<br>Date: ${esc(cert.installerSignatureDate)}</div>
    <div class="sig-block"><strong>Inspector:</strong> ${esc(cert.inspectorName)}<br>Position: ${esc(cert.inspectorPosition)}<br>Date: ${esc(cert.inspectorSignatureDate)}</div>
  </div>

  <p style="text-align:center;color:#999;margin-top:30px;font-size:10px;">Certificate #${esc(cert.certificateNumber)} — Generated by QuotePilot</p>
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
  const bodyLabel = cert.certificationBody ? `<div style="text-align:right;color:#666;font-size:11px;">${esc(cert.certificationBody)}</div>` : '';
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    body { font-family: Arial, sans-serif; font-size: 12px; margin: 20px; color: #333; }
    h1 { font-size: 16px; text-align: center; margin-bottom: 4px; }
    h2 { font-size: 13px; margin-top: 14px; border-bottom: 1px solid #ccc; padding-bottom: 4px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
    td, th { border: 1px solid #ccc; padding: 5px 7px; text-align: left; }
    th { background: #f5f5f5; font-weight: 600; }
  </style></head><body>
  ${bodyLabel}
  <h1>Minor Electrical Installation Works Certificate</h1>
  <p style="text-align:center;color:#666;font-size:11px;">BS 7671</p>

  <h2>Contractor</h2>
  <table><tr><td><strong>${esc(cert.contractorName)}</strong></td><td>${esc(cert.contractorPhone)}</td></tr>
  <tr><td colspan="2">${esc(cert.contractorRegistration)}</td></tr></table>

  <h2>Client</h2>
  <table><tr><td><strong>${esc(cert.clientName)}</strong></td><td>${esc(cert.clientAddress)}</td></tr></table>

  <h2>Installation & Work</h2>
  <table><tr><td><strong>Address:</strong> ${esc(cert.installationAddress)}</td></tr>
  <tr><td><strong>Description of work:</strong> ${esc(cert.descriptionOfWork)}</td></tr>
  <tr><td><strong>Date:</strong> ${esc(cert.dateOfInspection)}</td></tr></table>

  <h2>Circuit Details</h2>
  <table>
  <tr><th>Circuit</th><th>Type</th><th>Rating</th><th>RCD</th></tr>
  <tr><td>${esc(cert.meiwcCircuitDesignation)}</td><td>${esc(cert.meiwcCircuitType)}</td><td>${cert.meiwcCircuitRating ?? ''}A</td><td>${cert.meiwcRcdPresent ? `Yes ${cert.meiwcRcdRating ?? ''}mA` : 'No'}</td></tr>
  </table>

  <h2>Test Results</h2>
  <table>
  <tr><th>Insulation (M\u03A9)</th><th>R1+R2 (\u03A9)</th><th>Polarity</th><th>Zs (\u03A9)</th></tr>
  <tr><td>${cert.meiwcInsulationResistance ?? ''}</td><td>${cert.meiwcContinuity ?? ''}</td><td>${cert.meiwcPolarity ? '\u2713' : '\u2717'}</td><td>${cert.meiwcEarthFaultLoop ?? ''}</td></tr>
  </table>

  <h2>Declaration</h2>
  <p><strong>${esc(cert.inspectorName)}</strong> — ${esc(cert.inspectorPosition)}<br>Date: ${esc(cert.inspectorSignatureDate)}</p>

  <p style="text-align:center;color:#999;margin-top:20px;font-size:10px;">Certificate #${esc(cert.certificateNumber)} — Generated by QuotePilot</p>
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
