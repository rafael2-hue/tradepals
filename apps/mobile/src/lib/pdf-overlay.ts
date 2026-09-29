/**
 * pdf-overlay.ts
 *
 * Generates filled certificates by overlaying text on top of the actual
 * IET BS 7671 form images. Uses expo-print (HTML → PDF) with the form
 * page as a background image and absolutely positioned text fields.
 *
 * The form images are base64-encoded PNGs converted from the official PDFs.
 * Text is positioned at exact coordinates matching each field on the form.
 */

import { EICRCertificate, INSPECTION_SCHEDULE_ITEMS } from '../types/eicr';

// ── Conditional Expo imports ───────────────────────────────────────

let Print: any = null;
let Sharing: any = null;
let FileSystem: any = null;
let Asset: any = null;

try { Print = require('expo-print'); } catch { console.log('[pdf-overlay] expo-print not available'); }
try { Sharing = require('expo-sharing'); } catch { console.log('[pdf-overlay] expo-sharing not available'); }
try {
  FileSystem = require('expo-file-system/legacy');
} catch {
  try {
    const fs = require('expo-file-system');
    FileSystem = fs.default || fs;
  } catch { console.log('[pdf-overlay] expo-file-system not available'); }
}
try { Asset = require('expo-asset').Asset; } catch { console.log('[pdf-overlay] expo-asset not available'); }

// ── Helpers ────────────────────────────────────────────────────────

function esc(s: string | undefined | null): string {
  if (!s) return '';
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function formatDate(d: string | undefined | null): string {
  if (!d) return '';
  try {
    return new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  } catch { return d; }
}

/**
 * Load a PNG image from assets and return a base64 data URI.
 */
async function loadImageAsBase64(assetModule: number): Promise<string> {
  if (!Asset || !FileSystem) throw new Error('expo-asset/expo-file-system not available');
  const asset = Asset.fromModule(assetModule);
  await asset.downloadAsync();
  const encoding = FileSystem.EncodingType?.Base64 ?? 'base64';
  const base64 = await FileSystem.readAsStringAsync(asset.localUri!, { encoding });
  return `data:image/png;base64,${base64}`;
}

/**
 * Generate a positioned text field overlay div.
 * x, y are percentage positions from top-left of the page.
 */
function field(x: number, y: number, value: string | number | boolean | undefined | null, opts?: {
  width?: number; fontSize?: number; bold?: boolean; checkbox?: boolean;
}): string {
  if (value === undefined || value === null || value === '') return '';

  const text = opts?.checkbox
    ? (value ? '✓' : '')
    : esc(String(value));

  if (!text) return '';

  const fs = opts?.fontSize ?? 8;
  const w = opts?.width ? `width:${opts.width}%;` : '';
  const fw = opts?.bold ? 'font-weight:bold;' : '';

  return `<div style="position:absolute;left:${x}%;top:${y}%;font-size:${fs}pt;${w}${fw}color:#000;font-family:Arial,Helvetica,sans-serif;line-height:1.2;">${text}</div>`;
}

// ══════════════════════════════════════════════════════════════════════
// MEIWC — Minor Electrical Installation Works Certificate
// Form page is page 2 of meiwc-blank.pdf (meiwc-2.png)
// ══════════════════════════════════════════════════════════════════════

async function buildMEIWCHtml(cert: EICRCertificate): Promise<string> {
  const formImg = await loadImageAsBase64(require('../../assets/certificates/images/meiwc-2.png'));
  const c: any = cert;

  // All positions are % from top-left of the A4 page image
  const fields = [
    // PART 1
    field(25, 8.5, cert.clientName, { fontSize: 8 }),
    field(62, 8.5, formatDate(cert.dateOfInspection), { fontSize: 8 }),
    field(25, 10.5, cert.installationAddress, { fontSize: 8, width: 60 }),
    field(25, 12.8, cert.descriptionOfWork || c.meiwcDescription, { fontSize: 8, width: 60 }),
    field(25, 16, c.meiwcDepartures, { fontSize: 7, width: 60 }),
    field(90, 17.5, c.riskAssessmentAttached, { checkbox: true, fontSize: 10 }),
    field(10, 20, c.existingInstallationComments || c.meiwcComments, { fontSize: 7, width: 80 }),

    // PART 2 — Earthing
    field(36, 25.2, cert.supplyType?.includes('TN-S'), { checkbox: true, fontSize: 10 }),
    field(48, 25.2, cert.supplyType?.includes('TN-C-S'), { checkbox: true, fontSize: 10 }),
    field(58, 25.2, cert.supplyType?.includes('TT'), { checkbox: true, fontSize: 10 }),
    field(60, 27, c.meiwcZdb || cert.externalLoopImpedance, { fontSize: 8 }),
    field(14, 29.5, c.earthingConductorPresent !== false, { checkbox: true, fontSize: 10 }),
    field(42, 31, cert.waterBonded, { checkbox: true, fontSize: 10 }),
    field(52, 31, cert.gasBonded, { checkbox: true, fontSize: 10 }),
    field(60, 31, cert.oilBonded, { checkbox: true, fontSize: 10 }),
    field(73, 31, cert.structuralSteelBonded, { checkbox: true, fontSize: 10 }),

    // PART 3 — Circuit details
    field(17, 35.5, c.meiwcDbReference || (cert.circuits[0] as any)?.dbReference, { fontSize: 8 }),
    field(50, 35.5, c.meiwcDbLocation || cert.consumerUnitLocation, { fontSize: 8 }),
    field(12, 37.5, c.meiwcCircuitDesignation || cert.circuits[0]?.circuitDesignation, { fontSize: 8 }),
    field(33, 37.5, c.meiwcCircuitDescription || cert.circuits[0]?.circuitDesignation, { fontSize: 8 }),
    field(70, 37.5, c.meiwcReferenceMethod || cert.circuits[0]?.referenceMethod, { fontSize: 8 }),
    field(30, 39.5, c.meiwcConductorLive || cert.circuits[0]?.conductorSizeLive, { fontSize: 8 }),
    field(62, 39.5, c.meiwcConductorCpc || cert.circuits[0]?.conductorSizeCpc, { fontSize: 8 }),
    field(37, 41.5, c.meiwcOvercurrentBs, { fontSize: 8 }),
    field(53, 41.5, c.meiwcCircuitType || cert.circuits[0]?.overcurrentDevice, { fontSize: 8 }),
    field(68, 41.5, c.meiwcCircuitRating || cert.circuits[0]?.overcurrentRating, { fontSize: 8 }),
    field(12, 43.5, c.meiwcRcdBs, { fontSize: 8 }),
    field(27, 43.5, c.meiwcRcdType, { fontSize: 8 }),
    field(40, 43.5, c.meiwcRcdRatingA || cert.circuits[0]?.rcdRating, { fontSize: 8 }),
    field(73, 43.5, c.meiwcRcdRating || cert.circuits[0]?.rcdRating, { fontSize: 8 }),

    // PART 4 — Test results
    field(36, 50, c.meiwcContinuity || cert.circuits[0]?.continuityR1R2, { fontSize: 8 }),
    field(60, 50, c.meiwcR2 || cert.circuits[0]?.continuityR2, { fontSize: 8 }),
    field(40, 52, c.meiwcRingL, { fontSize: 8 }),
    field(55, 52, c.meiwcRingN, { fontSize: 8 }),
    field(72, 52, c.meiwcRingCpc, { fontSize: 8 }),
    field(28, 54, c.meiwcTestVoltage, { fontSize: 8 }),
    field(48, 54, c.meiwcInsulationResistance || cert.circuits[0]?.insulationResistanceLN, { fontSize: 8 }),
    field(72, 54, c.meiwcInsulationResistanceLE || cert.circuits[0]?.insulationResistanceLPE, { fontSize: 8 }),
    field(18, 56, c.meiwcPolarity || cert.circuits[0]?.polarity, { checkbox: true, fontSize: 10 }),
    field(72, 56, c.meiwcEarthFaultLoop || cert.circuits[0]?.zs, { fontSize: 8 }),
    field(55, 58, c.meiwcRcdTripTime, { fontSize: 8 }),
    field(82, 58, c.meiwcRcdTestButton, { checkbox: true, fontSize: 10 }),
    field(28, 60, c.meiwcAfddTestButton, { checkbox: true, fontSize: 10 }),
    field(18, 62, c.meiwcSpdConfirmed, { checkbox: true, fontSize: 10 }),

    // PART 5 — Declaration
    field(10, 72, cert.inspectorName || cert.contractorName, { fontSize: 9 }),
    field(22, 74, c.meiwcOnBehalfOf || cert.contractorName, { fontSize: 9 }),
    field(10, 76, cert.contractorAddress, { fontSize: 8, width: 40 }),
    field(58, 76, '', { fontSize: 8 }), // Signature placeholder
    field(58, 78, cert.inspectorPosition || 'Qualified Supervisor', { fontSize: 8 }),
    field(58, 80, formatDate(cert.inspectorSignatureDate) || formatDate(cert.dateOfInspection), { fontSize: 8 }),
  ];

  return `<!DOCTYPE html><html><head><meta charset="utf-8">
<style>
  @page { size: A4 portrait; margin: 0; }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { width: 210mm; height: 297mm; margin: 0; padding: 0; }
  .page { width: 210mm; height: 297mm; position: relative; overflow: hidden; page-break-after: always; }
  .page img { position: absolute; top: 0; left: 0; width: 100%; height: 100%; }
</style></head><body>
<div class="page">
  <img src="${formImg}" />
  ${fields.join('\n  ')}
</div>
</body></html>`;
}

// ══════════════════════════════════════════════════════════════════════
// EIC — Electrical Installation Certificate
// Pages 2-5 of eic-blank.pdf are the form pages
// ══════════════════════════════════════════════════════════════════════

async function buildEICHtml(cert: EICRCertificate): Promise<string> {
  const [page2, page3, page4, page5] = await Promise.all([
    loadImageAsBase64(require('../../assets/certificates/images/eic-2.png')),
    loadImageAsBase64(require('../../assets/certificates/images/eic-3.png')),
    loadImageAsBase64(require('../../assets/certificates/images/eic-4.png')),
    loadImageAsBase64(require('../../assets/certificates/images/eic-5.png')),
  ]);
  const c: any = cert;

  // Page 2 — Main certificate
  // Measured from horizontal lines: client=6.2%, address=10.65%, desc=16.37%, design=20.56%
  // construction=33.13%, inspection=40.66%, next=55.88%
  const p2 = [
    field(82, 2.5, cert.certificateNumber, { fontSize: 8 }),
    // Client details — field area between 6.2% and 10.65%
    field(8, 7.5, cert.clientName, { fontSize: 8, width: 75 }),
    field(8, 9, cert.clientAddress, { fontSize: 7, width: 75 }),
    // Installation address — between 10.65% and 16.37%
    field(8, 12, cert.installationAddress, { fontSize: 8, width: 75 }),
    field(8, 13.5, cert.installationAddress ? '' : '', { fontSize: 7 }), // second line
    // Description — between 16.37% and 20.56%
    field(20, 17.3, cert.installationDescription, { fontSize: 7, width: 40 }),
    field(20, 18.5, c.extentOfInstallation, { fontSize: 7, width: 40 }),
    // Checkboxes right side
    field(86, 16.8, c.installationType === 'new', { checkbox: true, fontSize: 9 }),
    field(86, 18.2, c.installationType === 'addition', { checkbox: true, fontSize: 9 }),
    field(86, 19.6, c.installationType === 'alteration', { checkbox: true, fontSize: 9 }),
    // Design departures — between 20.56% and 28.9%
    field(8, 25, c.designDepartures, { fontSize: 7, width: 80 }),
    // Designer No 1 signature — around 28.9%
    field(8, 29.5, c.designerName, { fontSize: 7 }),
    field(21, 29.5, formatDate(c.designerSignatureDate), { fontSize: 7 }),
    field(38, 29.5, c.designerName, { fontSize: 7 }),
    // FOR CONSTRUCTION — between 33.13% and 40.66%
    field(8, 38, c.installerName, { fontSize: 7 }),
    field(21, 38, formatDate(c.installerSignatureDate), { fontSize: 7 }),
    field(38, 38, c.installerName, { fontSize: 7 }),
    // FOR INSPECTION — between 40.66% and ~47%
    field(8, 47.5, cert.inspectorName, { fontSize: 7 }),
    field(21, 47.5, formatDate(cert.inspectorSignatureDate), { fontSize: 7 }),
    field(38, 47.5, cert.inspectorName, { fontSize: 7 }),
    // NEXT INSPECTION — around 55.88%
    field(56, 57, c.nextInspectionInterval || '5', { fontSize: 8 }),
  ];

  // Page 3 — Signatories + supply (measured from horizontal lines)
  // Signatories: 4.2%-24%, Supply: 25.6%-39%, Installation: 39%-57%, Switch: 57%-66%, Inspections: 66%-86%
  const p3 = [
    field(82, 1.5, cert.certificateNumber, { fontSize: 7 }),
    // Designer (No 1) — row at ~5.7%
    field(17, 5.5, c.designerName || cert.contractorName, { fontSize: 7 }),
    field(52, 5.5, c.designerCompany || cert.contractorName, { fontSize: 7 }),
    field(17, 7, cert.contractorAddress, { fontSize: 6, width: 30 }),
    field(65, 8.5, cert.contractorPhone, { fontSize: 6 }),
    // Constructor — row at ~15%
    field(17, 15.5, c.installerName || cert.contractorName, { fontSize: 7 }),
    field(52, 15.5, cert.contractorName, { fontSize: 7 }),
    // Inspector — row at ~20%
    field(17, 20, cert.inspectorName || cert.contractorName, { fontSize: 7 }),
    field(52, 20, cert.contractorName, { fontSize: 7 }),
    field(65, 22, cert.contractorPhone, { fontSize: 6 }),
    // Supply characteristics — earthing checkboxes (left column ~8%, starting at ~28%)
    field(8, 28.5, cert.supplyType?.includes('TN-C') && !cert.supplyType?.includes('TN-C-S'), { checkbox: true, fontSize: 8 }),
    field(8, 29.5, cert.supplyType?.includes('TN-S'), { checkbox: true, fontSize: 8 }),
    field(8, 30.5, cert.supplyType?.includes('TN-C-S'), { checkbox: true, fontSize: 8 }),
    field(8, 31.5, cert.supplyType?.includes('TT'), { checkbox: true, fontSize: 8 }),
    field(8, 32.5, cert.supplyType?.includes('IT'), { checkbox: true, fontSize: 8 }),
    // Supply params (middle column ~50%)
    field(52, 28, cert.supplyVoltage, { fontSize: 7 }),
    field(52, 29.2, cert.supplyFrequency, { fontSize: 7 }),
    field(52, 30.4, cert.prospectiveFaultCurrent, { fontSize: 7 }),
    field(52, 32, cert.externalLoopImpedance, { fontSize: 7 }),
    // Protective device (right column ~78%)
    field(78, 28, c.supplyProtectiveDevice, { fontSize: 7 }),
    field(78, 29.2, c.supplyProtectiveDeviceType, { fontSize: 7 }),
    field(78, 30.4, c.supplyNominalCurrent, { fontSize: 7 }),
    // Bonding checkboxes — around 50-53%
    field(17, 52, cert.waterBonded, { checkbox: true, fontSize: 8 }),
    field(27, 52, cert.gasBonded, { checkbox: true, fontSize: 8 }),
    field(40, 52, cert.oilBonded, { checkbox: true, fontSize: 8 }),
    field(58, 52, cert.structuralSteelBonded, { checkbox: true, fontSize: 8 }),
    field(75, 52, cert.lightningProtectionBonded, { checkbox: true, fontSize: 8 }),
    // Main switch — around 59-65%
    field(8, 60, cert.mainSwitchLocation || cert.consumerUnitLocation, { fontSize: 7 }),
    field(45, 60, c.mainSwitchRatedCurrent, { fontSize: 7 }),
    field(8, 61.5, c.mainSwitchBsStandard, { fontSize: 7 }),
    field(45, 61.5, c.mainSwitchRatedVoltage, { fontSize: 7 }),
  ];

  // Pages 4-5 are landscape circuit/test result schedules — just add circuit data
  const circuitRows = cert.circuits.map((cir, i) => {
    const y = 18 + (i * 3.5);
    if (y > 85) return ''; // Don't overflow
    return [
      field(2, y, cir.circuitNumber, { fontSize: 7 }),
      field(6, y, cir.circuitDesignation, { fontSize: 7, width: 15 }),
      field(24, y, cir.typeOfWiring, { fontSize: 6 }),
      field(30, y, cir.referenceMethod, { fontSize: 6 }),
      field(42, y, cir.conductorSizeLive, { fontSize: 7 }),
      field(50, y, cir.conductorSizeCpc, { fontSize: 7 }),
      field(58, y, cir.overcurrentDevice, { fontSize: 6 }),
      field(66, y, cir.overcurrentRating, { fontSize: 7 }),
      field(74, y, cir.rcdRating, { fontSize: 7 }),
    ].join('');
  }).join('');

  const testRows = cert.circuits.map((cir, i) => {
    const y = 18 + (i * 3.5);
    if (y > 85) return '';
    return [
      field(2, y, cir.circuitNumber, { fontSize: 7 }),
      field(14, y, cir.continuityR1R2, { fontSize: 7 }),
      field(22, y, cir.continuityR2, { fontSize: 7 }),
      field(36, y, cir.insulationResistanceLN, { fontSize: 7 }),
      field(44, y, cir.insulationResistanceLPE, { fontSize: 7 }),
      field(56, y, cir.polarity ? '✓' : '', { fontSize: 7 }),
      field(64, y, cir.zs, { fontSize: 7 }),
    ].join('');
  }).join('');

  // Portrait pages
  const portraitHtml = `<!DOCTYPE html><html><head><meta charset="utf-8">
<style>
  @page { size: A4 portrait; margin: 0; }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  .page { width: 210mm; height: 297mm; position: relative; overflow: hidden; page-break-after: always; }
  .page img { position: absolute; top: 0; left: 0; width: 100%; height: 100%; }
</style></head><body>
<div class="page"><img src="${page2}" />${p2.join('')}</div>
<div class="page"><img src="${page3}" />${p3.join('')}</div>
</body></html>`;

  // Landscape pages
  const landscapeHtml = `<!DOCTYPE html><html><head><meta charset="utf-8">
<style>
  @page { size: A4 landscape; margin: 0; }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  .page { width: 297mm; height: 210mm; position: relative; overflow: hidden; page-break-after: always; }
  .page img { position: absolute; top: 0; left: 0; width: 100%; height: 100%; }
</style></head><body>
<div class="page"><img src="${page4}" />${circuitRows}</div>
<div class="page"><img src="${page5}" />${testRows}</div>
</body></html>`;

  // Generate both PDFs and merge (expo-print can't mix orientations in one doc)
  // For now just return portrait+landscape as separate sections in one portrait doc
  // with landscape pages rotated via CSS transform
  return `<!DOCTYPE html><html><head><meta charset="utf-8">
<style>
  @page { size: A4 portrait; margin: 0; }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  .page { width: 210mm; height: 297mm; position: relative; overflow: hidden; page-break-after: always; }
  .page img { position: absolute; top: 0; left: 0; width: 100%; height: 100%; }
  .page-land { width: 210mm; height: 297mm; position: relative; overflow: hidden; page-break-after: always; }
  .page-land img { position: absolute; top: 50%; left: 50%; width: 297mm; height: 210mm; transform: translate(-50%, -50%) rotate(90deg); transform-origin: center center; }
</style></head><body>
<div class="page"><img src="${page2}" />${p2.join('')}</div>
<div class="page"><img src="${page3}" />${p3.join('')}</div>
<div class="page-land"><img src="${page4}" /></div>
<div class="page-land"><img src="${page5}" /></div>
</body></html>`;
}

// ══════════════════════════════════════════════════════════════════════
// EICR — Electrical Installation Condition Report
// Pages 2-5 are portrait form pages, 4-5 are landscape schedules
// ══════════════════════════════════════════════════════════════════════

async function buildEICRHtml(cert: EICRCertificate): Promise<string> {
  const [pg2, pg3, pg4, pg5, pg6, pg7, pg8, pg9] = await Promise.all([
    loadImageAsBase64(require('../../assets/certificates/images/eicr-02.png')),
    loadImageAsBase64(require('../../assets/certificates/images/eicr-03.png')),
    loadImageAsBase64(require('../../assets/certificates/images/eicr-04.png')),
    loadImageAsBase64(require('../../assets/certificates/images/eicr-05.png')),
    loadImageAsBase64(require('../../assets/certificates/images/eicr-06.png')),
    loadImageAsBase64(require('../../assets/certificates/images/eicr-07.png')),
    loadImageAsBase64(require('../../assets/certificates/images/eicr-08.png')),
    loadImageAsBase64(require('../../assets/certificates/images/eicr-09.png')),
  ]);
  const c: any = cert;

  // Page 2 — Sections A through H
  const p2fields = [
    field(85, 1.5, cert.certificateNumber, { fontSize: 8 }),
    // Section A — Person ordering
    field(8, 6.5, cert.clientName, { fontSize: 8, width: 80 }),
    field(8, 8, cert.clientAddress, { fontSize: 8, width: 80 }),
    // Section B — Reason
    field(8, 12, cert.reasonForInspection, { fontSize: 8, width: 80 }),
    field(42, 13.5, formatDate(cert.dateOfInspection), { fontSize: 8 }),
    // Section C — Installation
    field(8, 17.5, cert.installationOccupier, { fontSize: 8, width: 80 }),
    field(8, 19.5, cert.installationAddress, { fontSize: 8, width: 80 }),
    field(18, 22, cert.installationDescription, { fontSize: 8 }),
    field(16, 24, cert.estimatedAgeOfWiring, { fontSize: 8 }),
    field(40, 25.5, cert.evidenceOfAlterations === true ? '✓' : '', { fontSize: 9 }),
    field(50, 25.5, cert.evidenceOfAlterations === false ? '✓' : '', { fontSize: 9 }),
    field(68, 27, formatDate(cert.dateOfLastInspection), { fontSize: 8 }),
    // Section D — Extent & limitations
    field(8, 31.5, cert.extentOfInstallation || 'The whole of the installation', { fontSize: 7, width: 85 }),
    field(8, 34, cert.agreedLimitations, { fontSize: 7, width: 85 }),
    field(8, 37, cert.operationalLimitations, { fontSize: 7, width: 85 }),
    // Section E — Summary
    field(8, 48, c.conditionSummary || c.overallComments, { fontSize: 7, width: 85 }),
    // Section F — Recommendations / next inspection date
    field(72, 56, formatDate(cert.dateOfNextInspection), { fontSize: 8 }),
    // Section G — Declaration signatures
    field(8, 64, cert.inspectorName || cert.contractorName, { fontSize: 8 }),
    field(52, 64, c.authoriserName || cert.contractorName, { fontSize: 8 }),
    field(8, 67, cert.contractorName, { fontSize: 7 }),
    field(52, 67, cert.contractorName, { fontSize: 7 }),
    field(8, 69.5, cert.inspectorPosition || 'Qualified Supervisor', { fontSize: 7 }),
    field(52, 69.5, c.authoriserPosition || cert.inspectorPosition || 'Qualified Supervisor', { fontSize: 7 }),
    field(8, 72, cert.contractorAddress, { fontSize: 7, width: 35 }),
    field(52, 72, cert.contractorAddress, { fontSize: 7, width: 35 }),
    field(8, 76, formatDate(cert.inspectorSignatureDate) || formatDate(cert.dateOfInspection), { fontSize: 7 }),
    field(52, 76, formatDate(c.authoriserSignatureDate) || formatDate(cert.inspectorSignatureDate), { fontSize: 7 }),
  ];

  // Page 3 — Supply characteristics + installation particulars
  const p3fields = [
    // Earthing type checkboxes
    field(10, 4, cert.supplyType?.includes('TN-C') && !cert.supplyType?.includes('TN-C-S'), { checkbox: true, fontSize: 9 }),
    field(10, 5.5, cert.supplyType?.includes('TN-S'), { checkbox: true, fontSize: 9 }),
    field(10, 7, cert.supplyType?.includes('TN-C-S'), { checkbox: true, fontSize: 9 }),
    field(10, 8.5, cert.supplyType?.includes('TT'), { checkbox: true, fontSize: 9 }),
    field(10, 10, cert.supplyType?.includes('IT'), { checkbox: true, fontSize: 9 }),
    // Supply parameters
    field(52, 4, cert.supplyVoltage, { fontSize: 8 }),
    field(52, 6, cert.supplyFrequency, { fontSize: 8 }),
    field(52, 8, cert.prospectiveFaultCurrent, { fontSize: 8 }),
    field(52, 10, cert.externalLoopImpedance, { fontSize: 8 }),
    // Bonding
    field(42, 30, cert.waterBonded, { checkbox: true, fontSize: 9 }),
    field(52, 30, cert.gasBonded, { checkbox: true, fontSize: 9 }),
    field(60, 30, cert.oilBonded, { checkbox: true, fontSize: 9 }),
    field(72, 30, cert.structuralSteelBonded, { checkbox: true, fontSize: 9 }),
    // Main switch
    field(10, 38, cert.mainSwitchLocation || cert.consumerUnitLocation, { fontSize: 8 }),
    field(52, 38, c.mainSwitchRatedCurrent, { fontSize: 8 }),
    // Observations
    ...cert.observations.map((obs, i) => {
      const y = 58 + (i * 2.5);
      if (y > 90) return '';
      return field(5, y, `${obs.observation} — ${obs.code}`, { fontSize: 7, width: 75 })
        + field(85, y, obs.code, { fontSize: 8, bold: true });
    }),
  ];

  // Pages 4-5 are landscape (circuit details + test results)
  const circuitRows = cert.circuits.map((cir, i) => {
    const y = 18 + (i * 3.5);
    if (y > 85) return '';
    return [
      field(2, y, cir.circuitNumber, { fontSize: 7 }),
      field(6, y, cir.circuitDesignation, { fontSize: 7, width: 15 }),
      field(24, y, cir.typeOfWiring, { fontSize: 6 }),
      field(30, y, cir.referenceMethod, { fontSize: 6 }),
      field(42, y, cir.conductorSizeLive, { fontSize: 7 }),
      field(50, y, cir.conductorSizeCpc, { fontSize: 7 }),
      field(58, y, cir.overcurrentDevice, { fontSize: 6 }),
      field(66, y, cir.overcurrentRating, { fontSize: 7 }),
      field(74, y, cir.rcdRating, { fontSize: 7 }),
    ].join('');
  }).join('');

  const testRows = cert.circuits.map((cir, i) => {
    const y = 18 + (i * 3.5);
    if (y > 85) return '';
    return [
      field(2, y, cir.circuitNumber, { fontSize: 7 }),
      field(14, y, cir.continuityR1R2, { fontSize: 7 }),
      field(22, y, cir.continuityR2, { fontSize: 7 }),
      field(36, y, cir.insulationResistanceLN, { fontSize: 7 }),
      field(44, y, cir.insulationResistanceLPE, { fontSize: 7 }),
      field(56, y, cir.polarity ? '✓' : '', { fontSize: 7 }),
      field(64, y, cir.zs, { fontSize: 7 }),
    ].join('');
  }).join('');

  // Inspection schedule pages (6-9) — just overlay outcomes
  const inspectionFields: string[] = [];
  const ITEMS_PER_PAGE = 30;
  const schedulePages = [pg6, pg7, pg8, pg9];

  return `<!DOCTYPE html><html><head><meta charset="utf-8">
<style>
  @page { size: A4 portrait; margin: 0; }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  .page { width: 210mm; height: 297mm; position: relative; overflow: hidden; page-break-after: always; }
  .page img { position: absolute; top: 0; left: 0; width: 100%; height: 100%; }
  .page-land { width: 210mm; height: 297mm; position: relative; overflow: hidden; page-break-after: always; }
  .page-land img { position: absolute; top: 50%; left: 50%; width: 297mm; height: 210mm; transform: translate(-50%, -50%) rotate(90deg); transform-origin: center center; }
</style></head><body>
<div class="page"><img src="${pg2}" />${p2fields.join('')}</div>
<div class="page"><img src="${pg3}" />${p3fields.join('')}</div>
<div class="page-land"><img src="${pg4}" /></div>
<div class="page-land"><img src="${pg5}" /></div>
<div class="page"><img src="${pg6}" /></div>
<div class="page"><img src="${pg7}" /></div>
<div class="page"><img src="${pg8}" /></div>
<div class="page"><img src="${pg9}" /></div>
</body></html>`;
}

// ══════════════════════════════════════════════════════════════════════
// Public API
// ══════════════════════════════════════════════════════════════════════

export async function fillCertificatePdf(cert: EICRCertificate): Promise<string> {
  if (!Print) throw new Error('expo-print is not available');

  const type = cert.certificateType ?? 'eicr';
  let html: string;

  if (type === 'meiwc') {
    html = await buildMEIWCHtml(cert);
  } else if (type === 'eic') {
    html = await buildEICHtml(cert);
  } else {
    html = await buildEICRHtml(cert);
  }

  const { uri } = await Print.printToFileAsync({ html, base64: false });
  return uri;
}

export async function shareCertificatePdf(cert: EICRCertificate): Promise<void> {
  const uri = await fillCertificatePdf(cert);

  if (Sharing && await Sharing.isAvailableAsync()) {
    const typeLabel = (cert.certificateType ?? 'eicr').toUpperCase();
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: `Share ${typeLabel} Certificate`,
      UTI: 'com.adobe.pdf',
    });
  } else {
    throw new Error('Sharing is not available on this device');
  }
}
