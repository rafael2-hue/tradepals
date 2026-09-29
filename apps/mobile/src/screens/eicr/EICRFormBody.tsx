// SPT-250 — single-source-of-truth for the cert form body.
//
// Previously the collapsible-section form was inlined inside
// EICRReviewScreen.tsx, and EICRSectionHubScreen had to push to that
// screen to let the user edit fields. That push manifested as a second
// "sheet" stacked on top of the NewCertificate pageSheet (each with its
// own chrome), which was the bug.
//
// Extracting the form body here means BOTH screens can render the same
// editing surface inline. The component itself is unaware of which
// host it's rendering inside — props expose just the cert + setCert
// + the optional scroll-to-section hook.
//
// IMPORTANT: this component does NOT render its own ScrollView, header,
// or bottom action bar. Those belong to the host screen.

import React, { useCallback, useContext, useEffect, useMemo, useState, RefObject } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Switch,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing, layout } from '../../constants/spacing';
import { radii } from '../../constants/radii';
import { shadows } from '../../constants/shadows';
import { AddressAutocomplete } from '../../components/ui';
import {
  EICRCertificate,
  EICRCircuit,
  EICRObservation,
  EICRObservationCode,
  EICROverallCondition,
  EICRInspectionOutcome,
  CertificateType,
  INSPECTION_SCHEDULE_ITEMS,
} from '../../types/eicr';

// SPT-301 — per-cert-type signature roles. Drives the dynamic
// SignatureBlock rendering at the bottom of the form. Roles match the
// jsonb shape on eicr_certificates.signatures (migration 033).
type SignatureRole = 'inspector' | 'installer' | 'designer' | 'authoriser';
const SIGNATURE_ROLES_BY_TYPE: Record<CertificateType, Array<{ role: SignatureRole; label: string }>> = {
  eicr: [{ role: 'inspector', label: 'Inspector signature' }],
  eic: [
    { role: 'designer', label: 'Designer signature' },
    { role: 'installer', label: 'Constructor (installer) signature' },
    { role: 'inspector', label: 'Inspector signature' },
  ],
  meiwc: [{ role: 'installer', label: 'Installer signature' }],
};

// ── Code colour helpers (extracted from EICRReviewScreen) ─────────────

const buildCodeColors = (
  colors: ReturnType<typeof useColors>,
): Record<EICRObservationCode, { bg: string; text: string }> => ({
  'C1': { bg: colors.statusBg.error, text: colors.status.error },
  'C2': { bg: colors.statusBg.warning, text: colors.status.warning },
  'C3': { bg: colors.eicr.c3Bg, text: colors.eicr.c3Text },
  'FI': { bg: colors.statusBg.info, text: colors.text.secondary },
  'N/A': { bg: colors.bg.input, text: colors.text.tertiary },
});

const buildOutcomeColors = (
  colors: ReturnType<typeof useColors>,
): Record<EICRInspectionOutcome, { bg: string; text: string }> => ({
  '✓': { bg: colors.statusBg.success, text: colors.status.success },
  'C1': { bg: colors.statusBg.error, text: colors.status.error },
  'C2': { bg: colors.statusBg.warning, text: colors.status.warning },
  'C3': { bg: colors.eicr.c3Bg, text: colors.eicr.c3Text },
  'FI': { bg: colors.statusBg.info, text: colors.text.secondary },
  'N/A': { bg: colors.bg.input, text: colors.text.tertiary },
  'LIM': { bg: colors.eicr.limBg, text: colors.eicr.limText },
  'N/V': { bg: colors.bg.input, text: colors.text.secondary },
});

const ALL_OUTCOMES: EICRInspectionOutcome[] = ['✓', 'C1', 'C2', 'C3', 'FI', 'N/A', 'LIM', 'N/V'];

// ── Collapsible Section with left color indicator ─────────────────────

function CollapsibleSection({
  title,
  defaultExpanded = false,
  badge,
  children,
  sectionKey,
  onLayout,
  forceExpanded,
  hasData = false,
}: {
  title: string;
  defaultExpanded?: boolean;
  badge?: string;
  children: React.ReactNode;
  sectionKey?: string;
  onLayout?: (sectionKey: string, y: number) => void;
  forceExpanded?: boolean;
  hasData?: boolean;
}) {
  const colors = useColors();
  const sectionStyles = useMemo(() => makeSectionStyles(colors), [colors]);
  const [expanded, setExpanded] = useState(defaultExpanded || forceExpanded === true);

  useEffect(() => {
    if (forceExpanded) setExpanded(true);
  }, [forceExpanded]);

  const indicatorColor = hasData ? colors.status.success : colors.border.default;

  return (
    <View
      style={sectionStyles.container}
      onLayout={(e) => {
        if (sectionKey && onLayout) {
          onLayout(sectionKey, e.nativeEvent.layout.y);
        }
      }}
    >
      <View style={[sectionStyles.leftIndicator, { backgroundColor: indicatorColor }]} />
      <TouchableOpacity
        style={sectionStyles.header}
        onPress={() => setExpanded(!expanded)}
        activeOpacity={0.7}
       accessibilityRole="button">
        <View style={sectionStyles.headerLeft}>
          <Text style={sectionStyles.title}>{title}</Text>
          {badge ? (
            <View style={sectionStyles.badgePill}>
              <Text style={sectionStyles.badgeText}>{badge}</Text>
            </View>
          ) : null}
        </View>
        <Ionicons
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={18}
          color={colors.text.tertiary}
        />
      </TouchableOpacity>
      {expanded && <View style={sectionStyles.content}>{children}</View>}
    </View>
  );
}

const makeSectionStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  container: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    marginBottom: spacing.md,
    overflow: 'hidden',
    ...shadows.sm,
  },
  leftIndicator: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
    borderTopLeftRadius: radii.lg,
    borderBottomLeftRadius: radii.lg,
    zIndex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: layout.cardPadding,
    paddingLeft: layout.cardPadding + 4,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  title: {
    ...typography.label,
    color: colors.text.primary,
  },
  content: {
    paddingHorizontal: layout.cardPadding,
    paddingLeft: layout.cardPadding + 4,
    paddingBottom: layout.cardPadding,
  },
  badgePill: {
    backgroundColor: colors.status.warning,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  badgeText: {
    color: colors.white,
    ...typography.overline,
    fontSize: 10,
  },
});

// SPT-291 — locked context so 73 FieldRow / AddressFieldRow render sites
// don't each need an explicit `editable` prop drilled through. When the
// host cert is `status='completed'` and not in edit-override mode, the
// entire form body becomes read-only.
const EICRFormLockedContext = React.createContext(false);

// ── Field Row ────────────────────────────────────────────────────────

function FieldRow({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  multiline,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'numeric' | 'decimal-pad';
  multiline?: boolean;
}) {
  const colors = useColors();
  const fieldStyles = useMemo(() => makeFieldStyles(colors), [colors]);
  const locked = useContext(EICRFormLockedContext);
  return (
    <View style={fieldStyles.container}>
      <Text style={fieldStyles.label}>{label}</Text>
      <TextInput
        style={[fieldStyles.input, multiline && fieldStyles.multiline]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder || label}
        placeholderTextColor={colors.text.tertiary}
        keyboardType={keyboardType}
        multiline={multiline}
        editable={!locked}
      />
    </View>
  );
}

// SPT-120 — same shape as FieldRow but the input is an autocomplete
// picker. Used for installation + client address.
function AddressFieldRow({
  label,
  value,
  onChangeText,
  placeholder,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
}) {
  const colors = useColors();
  const fieldStyles = useMemo(() => makeFieldStyles(colors), [colors]);
  const locked = useContext(EICRFormLockedContext);
  return (
    <View style={fieldStyles.container}>
      <Text style={fieldStyles.label}>{label}</Text>
      <AddressAutocomplete
        value={value}
        onChange={({ address }) => onChangeText(address)}
        placeholder={placeholder || label}
        textInputStyle={fieldStyles.input}
        editable={!locked}
      />
    </View>
  );
}

const makeFieldStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  container: {
    marginBottom: spacing.lg,
  },
  label: {
    ...typography.overline,
    color: colors.text.secondary,
    marginBottom: spacing.sm,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border.default,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    ...typography.bodySm,
    color: colors.text.primary,
    backgroundColor: colors.bg.input,
    height: layout.inputHeight,
  },
  multiline: {
    minHeight: 72,
    height: undefined,
    textAlignVertical: 'top',
    paddingTop: spacing.md,
  },
});

// ── Observation Code Badge ───────────────────────────────────────────

function CodeBadge({ code }: { code: EICRObservationCode }) {
  const colors = useColors();
  const badgeStyles = useMemo(() => makeBadgeStyles(colors), [colors]);
  const codeColors = useMemo(() => buildCodeColors(colors), [colors]);
  const color = codeColors[code] || codeColors['N/A'];
  return (
    <View style={[badgeStyles.badge, { backgroundColor: color.bg }]}>
      <Text style={[badgeStyles.text, { color: color.text }]}>{code}</Text>
    </View>
  );
}

const makeBadgeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  badge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
  },
  text: {
    ...typography.overline,
    fontSize: 11,
    letterSpacing: 0.5,
  },
});

// ── Inspection Schedule Section ──────────────────────────────────────

function InspectionScheduleSection({
  outcomes,
  onUpdateOutcome,
}: {
  outcomes: Record<string, EICRInspectionOutcome>;
  onUpdateOutcome: (itemId: string, outcome: EICRInspectionOutcome) => void;
}) {
  const colors = useColors();
  const schedStyles = useMemo(() => makeSchedStyles(colors), [colors]);
  const outcomeColors = useMemo(() => buildOutcomeColors(colors), [colors]);
  const [expandedItem, setExpandedItem] = useState<string | null>(null);

  const sections = new Map<number, typeof INSPECTION_SCHEDULE_ITEMS>();
  for (const item of INSPECTION_SCHEDULE_ITEMS) {
    if (!sections.has(item.section)) sections.set(item.section, []);
    sections.get(item.section)!.push(item);
  }

  return (
    <View>
      {Array.from(sections.entries()).map(([sectionNum, items]) => {
        const issueCount = items.filter(i => {
          const o = outcomes[i.id];
          return o && o !== '✓';
        }).length;

        return (
          <CollapsibleSection
            key={sectionNum}
            title={`${sectionNum}. ${items[0].sectionTitle}`}
            badge={issueCount > 0 ? `${issueCount}` : undefined}
            hasData={issueCount > 0}
          >
            {items.map((item) => {
              const outcome: EICRInspectionOutcome = (outcomes[item.id] as EICRInspectionOutcome) || '✓';
              const oColor = outcomeColors[outcome] || outcomeColors['✓'];
              const isExpanded = expandedItem === item.id;

              return (
                <View key={item.id} style={schedStyles.itemRow}>
                  <View style={schedStyles.itemHeader}>
                    <Text style={schedStyles.itemId}>{item.id}</Text>
                    <Text style={schedStyles.itemDesc} numberOfLines={2}>{item.description}</Text>
                    <TouchableOpacity
                      onPress={() => setExpandedItem(isExpanded ? null : item.id)}
                      style={[schedStyles.outcomeBadge, { backgroundColor: oColor.bg }]}
                     accessibilityRole="button">
                      <Text style={[schedStyles.outcomeText, { color: oColor.text }]}>{outcome}</Text>
                    </TouchableOpacity>
                  </View>
                  {isExpanded && (
                    <View style={schedStyles.pickerRow}>
                      {ALL_OUTCOMES.map((o) => {
                        const c = outcomeColors[o];
                        const isSelected = o === outcome;
                        return (
                          <TouchableOpacity
                            key={o}
                            style={[
                              schedStyles.pickerItem,
                              isSelected && { backgroundColor: c.bg, borderColor: c.text },
                            ]}
                            onPress={() => {
                              onUpdateOutcome(item.id, o);
                              setExpandedItem(null);
                            }}
                           accessibilityRole="button">
                            <Text style={[
                              schedStyles.pickerText,
                              isSelected && { color: c.text, ...typography.captionBold },
                            ]}>{o}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}
                </View>
              );
            })}
          </CollapsibleSection>
        );
      })}
    </View>
  );
}

const makeSchedStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  itemRow: {
    marginBottom: spacing.sm,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  itemId: {
    ...typography.labelSm,
    color: colors.text.primary,
    width: 36,
  },
  itemDesc: {
    ...typography.caption,
    color: colors.text.secondary,
    flex: 1,
  },
  outcomeBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.sm,
    minWidth: 36,
    alignItems: 'center',
  },
  outcomeText: {
    ...typography.overline,
    fontSize: 11,
  },
  pickerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.sm,
    marginLeft: 44,
    marginBottom: spacing.xs,
  },
  pickerItem: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border.default,
    backgroundColor: colors.bg.card,
  },
  pickerText: {
    ...typography.caption,
    color: colors.text.secondary,
  },
});

// ── Numbered Item helper ─────────────────────────────────────────────

function NumberedLabel({ number }: { number: number }) {
  const colors = useColors();
  const numberedStyles = useMemo(() => makeNumberedStyles(colors), [colors]);
  const formatted = number < 10 ? `0${number}` : `${number}`;
  return (
    <View style={numberedStyles.container}>
      <Text style={numberedStyles.number}>{formatted}</Text>
    </View>
  );
}

const makeNumberedStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  container: {
    width: 36,
    marginRight: spacing.md,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: spacing.xs,
  },
  number: {
    ...typography.h2,
    color: colors.border.default,
  },
});

// ── Form Body ────────────────────────────────────────────────────────

type EICRFormBodyProps = {
  cert: EICRCertificate;
  setCert: React.Dispatch<React.SetStateAction<EICRCertificate>>;
  /** Optional section key to expand + scroll to on mount. */
  scrollToSection?: string;
  /** The host's ScrollView ref — required when scrollToSection is provided. */
  scrollViewRef?: RefObject<ScrollView | null>;
  /** SPT-291 — when true, every input in the form body is read-only.
   *  Used by EICRSectionHubScreen when the cert is completed + not in
   *  edit-override mode. */
  locked?: boolean;
};

export default function EICRFormBody({
  cert,
  setCert,
  scrollToSection,
  scrollViewRef,
  locked = false,
}: EICRFormBodyProps) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const fieldStyles = useMemo(() => makeFieldStyles(colors), [colors]);
  const codeColors = useMemo(() => buildCodeColors(colors), [colors]);

  const sectionOffsets = React.useRef<Record<string, number>>({});
  const hasScrolled = React.useRef(false);

  const handleSectionLayout = useCallback((key: string, y: number) => {
    sectionOffsets.current[key] = y;
    if (scrollToSection && !hasScrolled.current && sectionOffsets.current[scrollToSection] != null) {
      hasScrolled.current = true;
      setTimeout(() => {
        scrollViewRef?.current?.scrollTo({
          y: sectionOffsets.current[scrollToSection] ?? 0,
          animated: true,
        });
      }, 300);
    }
  }, [scrollToSection, scrollViewRef]);

  const updateField = useCallback((field: keyof EICRCertificate, value: any) => {
    setCert((prev) => ({ ...prev, [field]: value }));
  }, [setCert]);

  const updateCircuit = useCallback((index: number, field: keyof EICRCircuit, value: any) => {
    setCert((prev) => {
      const circuits = [...prev.circuits];
      circuits[index] = { ...circuits[index], [field]: value };
      return { ...prev, circuits };
    });
  }, [setCert]);

  const addCircuit = useCallback(() => {
    setCert((prev) => {
      const newCircuit: EICRCircuit = {
        circuitNumber: prev.circuits.length + 1,
        circuitDesignation: '',
        typeOfWiring: '',
        referenceMethod: '',
        overcurrentDevice: '',
        overcurrentRating: 0,
        rcdPresent: false,
        polarity: false,
      };
      return { ...prev, circuits: [...prev.circuits, newCircuit] };
    });
  }, [setCert]);

  const removeCircuit = useCallback((index: number) => {
    setCert((prev) => ({
      ...prev,
      circuits: prev.circuits.filter((_, i) => i !== index),
    }));
  }, [setCert]);

  const updateObservation = useCallback((index: number, field: keyof EICRObservation, value: any) => {
    setCert((prev) => {
      const observations = [...prev.observations];
      observations[index] = { ...observations[index], [field]: value };
      return { ...prev, observations };
    });
  }, [setCert]);

  const addObservation = useCallback(() => {
    setCert((prev) => {
      const newObs: EICRObservation = {
        id: `obs-${prev.observations.length + 1}`,
        itemNumber: `${prev.observations.length + 1}`,
        observation: '',
        code: 'C3',
      };
      return { ...prev, observations: [...prev.observations, newObs] };
    });
  }, [setCert]);

  const removeObservation = useCallback((index: number) => {
    setCert((prev) => ({
      ...prev,
      observations: prev.observations.filter((_, i) => i !== index),
    }));
  }, [setCert]);

  const updateInspectionOutcome = useCallback((itemId: string, outcome: EICRInspectionOutcome) => {
    setCert((prev) => {
      const outcomes = { ...(prev.inspectionOutcomes || {}) };
      if (outcome === '✓') {
        delete outcomes[itemId];
      } else {
        outcomes[itemId] = outcome;
      }
      return { ...prev, inspectionOutcomes: outcomes };
    });
  }, [setCert]);

  const scheduleIssueCount = Object.values(cert.inspectionOutcomes || {}).filter(v => v !== '✓').length;

  const sectionHasData = (key: string): boolean => {
    switch (key) {
      case 'certificate': return !!cert.certificateNumber;
      case 'installation': return !!cert.installationAddress;
      case 'extent': return !!cert.extentOfInstallation;
      case 'history': return !!cert.estimatedAgeOfWiring;
      case 'client': return !!cert.clientName;
      case 'contractor': return !!cert.contractorName;
      case 'supply': return !!cert.supplyType;
      case 'confirmations': return cert.supplyPolarityConfirmed === true;
      case 'earthing': return !!cert.earthingType;
      case 'consumer_unit': return !!cert.consumerUnitLocation;
      case 'main_switch': return !!cert.mainSwitchLocation;
      case 'circuits': return cert.circuits.length > 0;
      case 'observations': return cert.observations.length > 0;
      case 'inspection': return scheduleIssueCount > 0;
      case 'declaration': return !!cert.inspectorName;
      case 'overall': return !!cert.overallCondition;
      default: return false;
    }
  };

  return (
    <EICRFormLockedContext.Provider value={locked}>
      <CollapsibleSection title="Certificate" defaultExpanded={false} sectionKey="certificate" onLayout={handleSectionLayout} forceExpanded={scrollToSection === 'certificate'} hasData={sectionHasData('certificate')}>
        <FieldRow label="Certificate Number" value={cert.certificateNumber || ''} onChangeText={(v) => updateField('certificateNumber', v)} placeholder="Auto-generated if left blank" />
      </CollapsibleSection>

      <CollapsibleSection title="Installation Details" sectionKey="installation" onLayout={handleSectionLayout} forceExpanded={scrollToSection === 'installation'} hasData={sectionHasData('installation')}>
        <AddressFieldRow label="Address" value={cert.installationAddress || ''} onChangeText={(v) => updateField('installationAddress', v)} />
        <FieldRow label="Description" value={cert.installationDescription || ''} onChangeText={(v) => updateField('installationDescription', v)} placeholder="e.g. 3-bed semi-detached house" />
        <FieldRow label="Occupier" value={cert.installationOccupier || ''} onChangeText={(v) => updateField('installationOccupier', v)} />
        <FieldRow label="Date of Inspection" value={cert.dateOfInspection || ''} onChangeText={(v) => updateField('dateOfInspection', v)} placeholder="YYYY-MM-DD" />
        <FieldRow label="Reason for Inspection" value={cert.reasonForInspection || ''} onChangeText={(v) => updateField('reasonForInspection', v)} placeholder="e.g. Periodic, Change of tenancy" />
        <FieldRow label="Date of Next Inspection" value={cert.dateOfNextInspection || ''} onChangeText={(v) => updateField('dateOfNextInspection', v)} placeholder="YYYY-MM-DD" />
      </CollapsibleSection>

      <CollapsibleSection title="Extent & Limitations" sectionKey="extent" onLayout={handleSectionLayout} forceExpanded={scrollToSection === 'extent'} hasData={sectionHasData('extent')}>
        <FieldRow label="Extent of Installation" value={cert.extentOfInstallation || ''} onChangeText={(v) => updateField('extentOfInstallation', v)} placeholder="e.g. The whole of the installation" multiline />
        <FieldRow label="Agreed Limitations" value={cert.agreedLimitations || ''} onChangeText={(v) => updateField('agreedLimitations', v)} placeholder="e.g. Floor coverings not lifted" multiline />
        <FieldRow label="Operational Limitations" value={cert.operationalLimitations || ''} onChangeText={(v) => updateField('operationalLimitations', v)} multiline />
      </CollapsibleSection>

      <CollapsibleSection title="Installation History" sectionKey="history" onLayout={handleSectionLayout} forceExpanded={scrollToSection === 'history'} hasData={sectionHasData('history')}>
        <FieldRow label="Estimated Age of Wiring" value={cert.estimatedAgeOfWiring || ''} onChangeText={(v) => updateField('estimatedAgeOfWiring', v)} placeholder="e.g. Circa 1985" />
        <View style={styles.toggleRow}>
          <Text style={styles.toggleLabel}>Evidence of Alterations</Text>
          <Switch value={cert.evidenceOfAlterations ?? false} onValueChange={(v) => updateField('evidenceOfAlterations', v)} trackColor={{ false: colors.border.default, true: colors.status.success }} thumbColor={colors.white} />
        </View>
        {cert.evidenceOfAlterations && (
          <FieldRow label="Age of Alterations" value={cert.alterationsAge || ''} onChangeText={(v) => updateField('alterationsAge', v)} />
        )}
        <FieldRow label="Date of Last Inspection" value={cert.dateOfLastInspection || ''} onChangeText={(v) => updateField('dateOfLastInspection', v)} placeholder="YYYY-MM-DD" />
        <FieldRow label="Previous Certificate Number" value={cert.previousCertificateNumber || ''} onChangeText={(v) => updateField('previousCertificateNumber', v)} />
        <View style={styles.toggleRow}>
          <Text style={styles.toggleLabel}>Installation Records Available</Text>
          <Switch value={cert.installationRecordsAvailable ?? false} onValueChange={(v) => updateField('installationRecordsAvailable', v)} trackColor={{ false: colors.border.default, true: colors.status.success }} thumbColor={colors.white} />
        </View>
        {cert.installationRecordsAvailable && (
          <FieldRow label="Records Held By" value={cert.recordsHeldBy || ''} onChangeText={(v) => updateField('recordsHeldBy', v)} />
        )}
      </CollapsibleSection>

      <CollapsibleSection title="Client Details" sectionKey="client" onLayout={handleSectionLayout} forceExpanded={scrollToSection === 'client'} hasData={sectionHasData('client')}>
        <FieldRow label="Client Name" value={cert.clientName || ''} onChangeText={(v) => updateField('clientName', v)} />
        <AddressFieldRow label="Client Address" value={cert.clientAddress || ''} onChangeText={(v) => updateField('clientAddress', v)} />
        <FieldRow label="Client Phone" value={cert.clientPhone || ''} onChangeText={(v) => updateField('clientPhone', v)} keyboardType="default" />
        <FieldRow label="Client Email" value={cert.clientEmail || ''} onChangeText={(v) => updateField('clientEmail', v)} />
      </CollapsibleSection>

      <CollapsibleSection title="Contractor Details" sectionKey="contractor" onLayout={handleSectionLayout} forceExpanded={scrollToSection === 'contractor'} hasData={sectionHasData('contractor')}>
        <FieldRow label="Contractor Name" value={cert.contractorName || ''} onChangeText={(v) => updateField('contractorName', v)} />
        <FieldRow label="Address" value={cert.contractorAddress || ''} onChangeText={(v) => updateField('contractorAddress', v)} />
        <FieldRow label="Phone" value={cert.contractorPhone || ''} onChangeText={(v) => updateField('contractorPhone', v)} />
        <FieldRow label="Email" value={cert.contractorEmail || ''} onChangeText={(v) => updateField('contractorEmail', v)} />
        <FieldRow label="Registration Number" value={cert.contractorRegistration || ''} onChangeText={(v) => updateField('contractorRegistration', v)} placeholder="e.g. NICEIC, NAPIT" />
      </CollapsibleSection>

      <CollapsibleSection title="Supply Characteristics" sectionKey="supply" onLayout={handleSectionLayout} forceExpanded={scrollToSection === 'supply'} hasData={sectionHasData('supply')}>
        <FieldRow label="Supply Type" value={cert.supplyType || ''} onChangeText={(v) => updateField('supplyType', v)} placeholder="e.g. TN-C-S, TN-S, TT" />
        <FieldRow label="Voltage (V)" value={cert.supplyVoltage?.toString() || ''} onChangeText={(v) => updateField('supplyVoltage', parseFloat(v) || undefined)} keyboardType="numeric" />
        <FieldRow label="Frequency (Hz)" value={cert.supplyFrequency?.toString() || ''} onChangeText={(v) => updateField('supplyFrequency', parseFloat(v) || undefined)} keyboardType="numeric" />
        <FieldRow label="Phases" value={cert.supplyPhases?.toString() || ''} onChangeText={(v) => updateField('supplyPhases', parseInt(v) || undefined)} keyboardType="numeric" />
        <FieldRow label="Protective Device" value={cert.supplyProtectiveDevice || ''} onChangeText={(v) => updateField('supplyProtectiveDevice', v)} placeholder="e.g. 100A BS 1361 Type II" />
        <FieldRow label="Ze (external loop impedance)" value={cert.externalLoopImpedance?.toString() || ''} onChangeText={(v) => updateField('externalLoopImpedance', parseFloat(v) || undefined)} keyboardType="decimal-pad" />
        <FieldRow label="Ipf (prospective fault current kA)" value={cert.prospectiveFaultCurrent?.toString() || ''} onChangeText={(v) => updateField('prospectiveFaultCurrent', parseFloat(v) || undefined)} keyboardType="decimal-pad" />
        <FieldRow label="Means of Earthing" value={cert.meansOfEarthing || ''} onChangeText={(v) => updateField('meansOfEarthing', v)} />
        <FieldRow label="Maximum Demand" value={cert.maximumDemand || ''} onChangeText={(v) => updateField('maximumDemand', v)} />
      </CollapsibleSection>

      <CollapsibleSection title="Confirmations" sectionKey="confirmations" onLayout={handleSectionLayout} forceExpanded={scrollToSection === 'confirmations'} hasData={sectionHasData('confirmations')}>
        <View style={styles.toggleRow}>
          <Text style={styles.toggleLabel}>Supply Polarity Confirmed</Text>
          <Switch value={cert.supplyPolarityConfirmed ?? false} onValueChange={(v) => updateField('supplyPolarityConfirmed', v)} trackColor={{ false: colors.border.default, true: colors.status.success }} thumbColor={colors.white} />
        </View>
        <View style={styles.toggleRow}>
          <Text style={styles.toggleLabel}>Phase Sequence Confirmed</Text>
          <Switch value={cert.phaseSequenceConfirmed ?? false} onValueChange={(v) => updateField('phaseSequenceConfirmed', v)} trackColor={{ false: colors.border.default, true: colors.status.success }} thumbColor={colors.white} />
        </View>
      </CollapsibleSection>

      <CollapsibleSection title="Earthing Arrangements" sectionKey="earthing" onLayout={handleSectionLayout} forceExpanded={scrollToSection === 'earthing'} hasData={sectionHasData('earthing')}>
        <FieldRow label="Earthing Type" value={cert.earthingType || ''} onChangeText={(v) => updateField('earthingType', v)} placeholder="e.g. TN-C-S (PME)" />
        <FieldRow label="Main Earth Conductor" value={cert.mainEarthConductorSize || ''} onChangeText={(v) => updateField('mainEarthConductorSize', v)} placeholder="e.g. 16mm²" />
        <FieldRow label="Main Bonding Conductor" value={cert.mainBondingConductorSize || ''} onChangeText={(v) => updateField('mainBondingConductorSize', v)} placeholder="e.g. 10mm²" />
        <FieldRow label="Earthing Conductor Material" value={cert.earthingConductorMaterial || ''} onChangeText={(v) => updateField('earthingConductorMaterial', v)} placeholder="e.g. Copper" />
        <FieldRow label="Earthing Conductor CSA" value={cert.earthingConductorCsa || ''} onChangeText={(v) => updateField('earthingConductorCsa', v)} />
        <FieldRow label="Bonding Conductor Material" value={cert.bondingConductorMaterial || ''} onChangeText={(v) => updateField('bondingConductorMaterial', v)} />
        <FieldRow label="Bonding Conductor CSA" value={cert.bondingConductorCsa || ''} onChangeText={(v) => updateField('bondingConductorCsa', v)} />
        <View style={styles.toggleRow}>
          <Text style={styles.toggleLabel}>Water Bonded</Text>
          <Switch value={cert.waterBonded ?? false} onValueChange={(v) => updateField('waterBonded', v)} trackColor={{ false: colors.border.default, true: colors.status.success }} thumbColor={colors.white} />
        </View>
        <View style={styles.toggleRow}>
          <Text style={styles.toggleLabel}>Gas Bonded</Text>
          <Switch value={cert.gasBonded ?? false} onValueChange={(v) => updateField('gasBonded', v)} trackColor={{ false: colors.border.default, true: colors.status.success }} thumbColor={colors.white} />
        </View>
        <View style={styles.toggleRow}>
          <Text style={styles.toggleLabel}>Oil Bonded</Text>
          <Switch value={cert.oilBonded ?? false} onValueChange={(v) => updateField('oilBonded', v)} trackColor={{ false: colors.border.default, true: colors.status.success }} thumbColor={colors.white} />
        </View>
        <View style={styles.toggleRow}>
          <Text style={styles.toggleLabel}>Structural Steel Bonded</Text>
          <Switch value={cert.structuralSteelBonded ?? false} onValueChange={(v) => updateField('structuralSteelBonded', v)} trackColor={{ false: colors.border.default, true: colors.status.success }} thumbColor={colors.white} />
        </View>
        <View style={styles.toggleRow}>
          <Text style={styles.toggleLabel}>Lightning Protection Bonded</Text>
          <Switch value={cert.lightningProtectionBonded ?? false} onValueChange={(v) => updateField('lightningProtectionBonded', v)} trackColor={{ false: colors.border.default, true: colors.status.success }} thumbColor={colors.white} />
        </View>
        <FieldRow label="Additional Bonding / Other Services" value={cert.additionalBondingOtherServices || cert.otherBonding || ''} onChangeText={(v) => updateField('additionalBondingOtherServices', v)} />
      </CollapsibleSection>

      <CollapsibleSection title="Consumer Unit" sectionKey="consumer_unit" onLayout={handleSectionLayout} forceExpanded={scrollToSection === 'consumer_unit'} hasData={sectionHasData('consumer_unit')}>
        <FieldRow label="Location" value={cert.consumerUnitLocation || ''} onChangeText={(v) => updateField('consumerUnitLocation', v)} placeholder="e.g. Under stairs" />
        <FieldRow label="Type" value={cert.consumerUnitType || ''} onChangeText={(v) => updateField('consumerUnitType', v)} placeholder="e.g. 18th Edition dual RCD" />
        <FieldRow label="Condition" value={cert.consumerUnitCondition || ''} onChangeText={(v) => updateField('consumerUnitCondition', v)} placeholder="e.g. Good, Fair, Poor" />
      </CollapsibleSection>

      <CollapsibleSection title="Main Switch & RCD" sectionKey="main_switch" onLayout={handleSectionLayout} forceExpanded={scrollToSection === 'main_switch'} hasData={sectionHasData('main_switch')}>
        <FieldRow label="Main Switch Location" value={cert.mainSwitchLocation || ''} onChangeText={(v) => updateField('mainSwitchLocation', v)} />
        <FieldRow label="BS/EN Standard" value={cert.mainSwitchBsStandard || ''} onChangeText={(v) => updateField('mainSwitchBsStandard', v)} placeholder="e.g. BS EN 60947-3" />
        <FieldRow label="Number of Poles" value={cert.mainSwitchNumberOfPoles?.toString() || ''} onChangeText={(v) => updateField('mainSwitchNumberOfPoles', parseInt(v) || undefined)} keyboardType="numeric" />
        <FieldRow label="Rated Voltage (V)" value={cert.mainSwitchRatedVoltage?.toString() || ''} onChangeText={(v) => updateField('mainSwitchRatedVoltage', parseInt(v) || undefined)} keyboardType="numeric" />
        <FieldRow label="Rated Current (A)" value={cert.mainSwitchRatedCurrent?.toString() || ''} onChangeText={(v) => updateField('mainSwitchRatedCurrent', parseInt(v) || undefined)} keyboardType="numeric" />
        <FieldRow label="Fuse Rating (A)" value={cert.mainSwitchFuseRating?.toString() || ''} onChangeText={(v) => updateField('mainSwitchFuseRating', parseInt(v) || undefined)} keyboardType="numeric" />
        <FieldRow label="Conductor Material" value={cert.mainSwitchConductorMaterial || ''} onChangeText={(v) => updateField('mainSwitchConductorMaterial', v)} placeholder="e.g. Copper" />
        <FieldRow label="Conductor CSA" value={cert.mainSwitchConductorCsa || ''} onChangeText={(v) => updateField('mainSwitchConductorCsa', v)} placeholder="e.g. 25mm²" />

        <Text style={[fieldStyles.label, { marginTop: spacing.lg }]}>FRONT END RCD</Text>
        <View style={styles.toggleRow}>
          <Text style={styles.toggleLabel}>RCD Present</Text>
          <Switch value={cert.frontEndRcdPresent ?? false} onValueChange={(v) => updateField('frontEndRcdPresent', v)} trackColor={{ false: colors.border.default, true: colors.status.success }} thumbColor={colors.white} />
        </View>
        {cert.frontEndRcdPresent && (
          <>
            <FieldRow label="RCD Type" value={cert.frontEndRcdType || ''} onChangeText={(v) => updateField('frontEndRcdType', v)} placeholder="e.g. Type A, Type AC" />
            <FieldRow label="Rated Current (mA)" value={cert.frontEndRcdRatedCurrent?.toString() || ''} onChangeText={(v) => updateField('frontEndRcdRatedCurrent', parseInt(v) || undefined)} keyboardType="numeric" />
            <FieldRow label="Operating Time (ms)" value={cert.frontEndRcdOperatingTime?.toString() || ''} onChangeText={(v) => updateField('frontEndRcdOperatingTime', parseInt(v) || undefined)} keyboardType="numeric" />
            <View style={styles.toggleRow}>
              <Text style={styles.toggleLabel}>S-Type (Time Delayed)</Text>
              <Switch value={cert.frontEndRcdSType ?? false} onValueChange={(v) => updateField('frontEndRcdSType', v)} trackColor={{ false: colors.border.default, true: colors.status.success }} thumbColor={colors.white} />
            </View>
          </>
        )}
      </CollapsibleSection>

      <CollapsibleSection title={`Circuits (${cert.circuits.length})`} sectionKey="circuits" onLayout={handleSectionLayout} forceExpanded={scrollToSection === 'circuits'} hasData={sectionHasData('circuits')}>
        {cert.circuits.map((circuit, index) => (
          <View key={index} style={styles.numberedItem}>
            <NumberedLabel number={index + 1} />
            <View style={styles.numberedContent}>
              <View style={styles.circuitHeader}>
                <Text style={styles.circuitTitle}>Circuit {circuit.circuitNumber}</Text>
                <TouchableOpacity onPress={() => removeCircuit(index)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityRole="button">
                  <Ionicons name="trash-outline" size={16} color={colors.status.error} />
                </TouchableOpacity>
              </View>
              <FieldRow label="Designation" value={circuit.circuitDesignation} onChangeText={(v) => updateCircuit(index, 'circuitDesignation', v)} placeholder="e.g. Lighting GF" />
              <FieldRow label="Wiring Type" value={circuit.typeOfWiring} onChangeText={(v) => updateCircuit(index, 'typeOfWiring', v)} placeholder="e.g. T&E PVC/PVC" />
              <FieldRow label="Overcurrent Device" value={circuit.overcurrentDevice} onChangeText={(v) => updateCircuit(index, 'overcurrentDevice', v)} placeholder="e.g. MCB Type B" />
              <FieldRow label="Rating (A)" value={circuit.overcurrentRating?.toString() || ''} onChangeText={(v) => updateCircuit(index, 'overcurrentRating', parseFloat(v) || 0)} keyboardType="numeric" />
              <View style={styles.toggleRow}>
                <Text style={styles.toggleLabel}>RCD Present</Text>
                <Switch value={circuit.rcdPresent} onValueChange={(v) => updateCircuit(index, 'rcdPresent', v)} trackColor={{ false: colors.border.default, true: colors.status.success }} thumbColor={colors.white} />
              </View>
              <FieldRow label="Insulation L-N (MΩ)" value={circuit.insulationResistanceLN?.toString() || ''} onChangeText={(v) => updateCircuit(index, 'insulationResistanceLN', parseFloat(v) || undefined)} keyboardType="decimal-pad" />
              <FieldRow label="Insulation L-PE (MΩ)" value={circuit.insulationResistanceLPE?.toString() || ''} onChangeText={(v) => updateCircuit(index, 'insulationResistanceLPE', parseFloat(v) || undefined)} keyboardType="decimal-pad" />
              <FieldRow label="R1+R2 (Ω)" value={circuit.continuityR1R2?.toString() || ''} onChangeText={(v) => updateCircuit(index, 'continuityR1R2', parseFloat(v) || undefined)} keyboardType="decimal-pad" />
              <FieldRow label="Zs (Ω)" value={circuit.zs?.toString() || ''} onChangeText={(v) => updateCircuit(index, 'zs', parseFloat(v) || undefined)} keyboardType="decimal-pad" />
              <View style={styles.toggleRow}>
                <Text style={styles.toggleLabel}>Polarity Confirmed</Text>
                <Switch value={circuit.polarity} onValueChange={(v) => updateCircuit(index, 'polarity', v)} trackColor={{ false: colors.border.default, true: colors.status.success }} thumbColor={colors.white} />
              </View>
              {circuit.observationCode && (
                <View style={styles.circuitObsRow}>
                  <CodeBadge code={circuit.observationCode} />
                  {circuit.observations && <Text style={styles.circuitObsText}>{circuit.observations}</Text>}
                </View>
              )}
            </View>
          </View>
        ))}
        <TouchableOpacity style={styles.addButton} onPress={addCircuit} activeOpacity={0.7} accessibilityRole="button">
          <Ionicons name="add-circle-outline" size={18} color={colors.text.primary} />
          <Text style={styles.addButtonText}>Add Circuit</Text>
        </TouchableOpacity>
      </CollapsibleSection>

      <CollapsibleSection title={`Observations (${cert.observations.length})`} sectionKey="observations" onLayout={handleSectionLayout} forceExpanded={scrollToSection === 'observations'} hasData={sectionHasData('observations')}>
        {cert.observations.map((obs, index) => (
          <View key={obs.id} style={styles.numberedItem}>
            <NumberedLabel number={index + 1} />
            <View style={styles.numberedContent}>
              <View style={styles.observationHeader}>
                <View style={styles.observationHeaderLeft}>
                  <CodeBadge code={obs.code} />
                </View>
                <TouchableOpacity onPress={() => removeObservation(index)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityRole="button">
                  <Ionicons name="trash-outline" size={16} color={colors.status.error} />
                </TouchableOpacity>
              </View>
              <FieldRow label="Observation" value={obs.observation} onChangeText={(v) => updateObservation(index, 'observation', v)} multiline />
              <FieldRow label="Location" value={obs.location || ''} onChangeText={(v) => updateObservation(index, 'location', v)} />
              <FieldRow label="Recommendation" value={obs.recommendation || ''} onChangeText={(v) => updateObservation(index, 'recommendation', v)} multiline />
              <View style={styles.codeSelector}>
                {(['C1', 'C2', 'C3', 'FI', 'N/A'] as EICRObservationCode[]).map((code) => (
                  <TouchableOpacity
                    key={code}
                    style={[
                      styles.codeSelectorItem,
                      obs.code === code && { backgroundColor: codeColors[code].bg, borderColor: codeColors[code].text },
                    ]}
                    onPress={() => updateObservation(index, 'code', code)}
                    activeOpacity={0.7}
                   accessibilityRole="button">
                    <Text style={[
                      styles.codeSelectorText,
                      obs.code === code && { color: codeColors[code].text, ...typography.captionBold },
                    ]}>{code}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>
        ))}
        <TouchableOpacity style={styles.addButton} onPress={addObservation} activeOpacity={0.7} accessibilityRole="button">
          <Ionicons name="add-circle-outline" size={18} color={colors.text.primary} />
          <Text style={styles.addButtonText}>Add Observation</Text>
        </TouchableOpacity>
      </CollapsibleSection>

      <CollapsibleSection
        title="Inspection Schedule"
        badge={scheduleIssueCount > 0 ? `${scheduleIssueCount} flagged` : undefined}
        sectionKey="inspection"
        onLayout={handleSectionLayout}
        forceExpanded={scrollToSection === 'inspection'}
        hasData={sectionHasData('inspection')}
      >
        <InspectionScheduleSection
          outcomes={cert.inspectionOutcomes || {}}
          onUpdateOutcome={updateInspectionOutcome}
        />
      </CollapsibleSection>

      <CollapsibleSection title="Declaration" sectionKey="declaration" onLayout={handleSectionLayout} forceExpanded={scrollToSection === 'declaration'} hasData={sectionHasData('declaration')}>
        <FieldRow label="Inspector Name" value={cert.inspectorName || ''} onChangeText={(v) => updateField('inspectorName', v)} placeholder={cert.contractorName || 'Inspector name'} />
        <FieldRow label="Inspector Position" value={cert.inspectorPosition || ''} onChangeText={(v) => updateField('inspectorPosition', v)} placeholder="e.g. Qualified Supervisor" />
        <FieldRow label="Inspector Signature Date" value={cert.inspectorSignatureDate || ''} onChangeText={(v) => updateField('inspectorSignatureDate', v)} placeholder="YYYY-MM-DD" />
        <FieldRow label="Authoriser Name" value={cert.authoriserName || ''} onChangeText={(v) => updateField('authoriserName', v)} placeholder={cert.inspectorName || cert.contractorName || 'Authoriser name'} />
        <FieldRow label="Authoriser Position" value={cert.authoriserPosition || ''} onChangeText={(v) => updateField('authoriserPosition', v)} />
        <FieldRow label="Authoriser Signature Date" value={cert.authoriserSignatureDate || ''} onChangeText={(v) => updateField('authoriserSignatureDate', v)} placeholder="YYYY-MM-DD" />
      </CollapsibleSection>

      <CollapsibleSection title="Overall Assessment" sectionKey="overall" onLayout={handleSectionLayout} forceExpanded={scrollToSection === 'overall'} hasData={sectionHasData('overall')}>
        <Text style={fieldStyles.label}>OVERALL CONDITION</Text>
        <View style={styles.conditionToggle}>
          <TouchableOpacity
            style={[
              styles.conditionOption,
              cert.overallCondition === 'satisfactory' && styles.conditionOptionSatisfactory,
            ]}
            onPress={() => updateField('overallCondition', 'satisfactory' as EICROverallCondition)}
            activeOpacity={0.7}
           accessibilityRole="button">
            <Ionicons
              name={cert.overallCondition === 'satisfactory' ? 'checkmark-circle' : 'ellipse-outline'}
              size={18}
              color={cert.overallCondition === 'satisfactory' ? colors.status.success : colors.text.tertiary}
            />
            <Text style={[
              styles.conditionOptionText,
              cert.overallCondition === 'satisfactory' && { color: colors.status.success, ...typography.captionBold },
            ]}>Satisfactory</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.conditionOption,
              cert.overallCondition === 'unsatisfactory' && styles.conditionOptionUnsatisfactory,
            ]}
            onPress={() => updateField('overallCondition', 'unsatisfactory' as EICROverallCondition)}
            activeOpacity={0.7}
           accessibilityRole="button">
            <Ionicons
              name={cert.overallCondition === 'unsatisfactory' ? 'checkmark-circle' : 'ellipse-outline'}
              size={18}
              color={cert.overallCondition === 'unsatisfactory' ? colors.status.error : colors.text.tertiary}
            />
            <Text style={[
              styles.conditionOptionText,
              cert.overallCondition === 'unsatisfactory' && { color: colors.status.error, ...typography.captionBold },
            ]}>Unsatisfactory</Text>
          </TouchableOpacity>
        </View>
        <FieldRow label="Overall Comments" value={cert.overallComments || ''} onChangeText={(v) => updateField('overallComments', v)} multiline />
      </CollapsibleSection>

      {/* SPT-301 — per-cert-type signature blocks. EICR has one signer
          (inspector); EIC needs three (designer / installer / inspector);
          MEIWC has one (installer). Source of truth: SIGNATURE_ROLES_BY_TYPE. */}
      <CollapsibleSection
        title="Signature"
        sectionKey="signature"
        onLayout={handleSectionLayout}
        forceExpanded={scrollToSection === 'signature'}
        hasData={!!(cert.signatures && Object.values(cert.signatures).some(Boolean))}
      >
        {SIGNATURE_ROLES_BY_TYPE[cert.certificateType ?? 'eicr'].map(({ role, label }) => (
          <SignatureBlock
            key={role}
            label={label}
            value={cert.signatures?.[role]}
            locked={locked}
            onCapture={(sig) =>
              setCert((prev) => ({
                ...prev,
                signatures: { ...(prev.signatures ?? {}), [role]: sig },
              }))
            }
            onClear={() =>
              setCert((prev) => {
                const next = { ...(prev.signatures ?? {}) };
                delete next[role];
                return { ...prev, signatures: next };
              })
            }
          />
        ))}
      </CollapsibleSection>
    </EICRFormLockedContext.Provider>
  );
}

// SPT-292 — single signature slot. Shows a preview if captured, a
// 'Tap to sign' placeholder otherwise. Tapping navigates to the
// shared SignatureCaptureScreen and passes back the base64 PNG via
// an onCapture callback set on the route params. When locked the
// preview renders but the tap is disabled.
function SignatureBlock({
  label,
  value,
  locked,
  onCapture,
  onClear,
}: {
  label: string;
  value: string | undefined;
  locked: boolean;
  onCapture: (sig: string) => void;
  onClear: () => void;
}) {
  const colors = useColors();
  const navigation = useNavigation<any>();
  const fieldStyles = useMemo(() => makeFieldStyles(colors), [colors]);
  const sigStyles = useMemo(() => makeSignatureStyles(colors), [colors]);

  const openCapture = () => {
    if (locked) return;
    navigation.navigate('SignatureCapture', {
      initialSignature: value,
      onCapture,
      title: 'Sign certificate',
      description:
        'Sign in the box below — this signature will appear on the certificate PDF.',
    });
  };

  return (
    <View style={fieldStyles.container}>
      <Text style={fieldStyles.label}>{label}</Text>
      {value ? (
        <View style={sigStyles.previewWrap}>
          <Image source={{ uri: value }} style={sigStyles.preview} resizeMode="contain" />
          {!locked && (
            <View style={sigStyles.previewActions}>
              <TouchableOpacity onPress={openCapture} style={sigStyles.previewBtn} activeOpacity={0.7} accessibilityRole="button">
                <Ionicons name="pencil-outline" size={14} color={colors.text.secondary} />
                <Text style={sigStyles.previewBtnText}>Redo</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={onClear} style={sigStyles.previewBtn} activeOpacity={0.7} accessibilityRole="button">
                <Ionicons name="trash-outline" size={14} color={colors.status.error} />
                <Text style={[sigStyles.previewBtnText, { color: colors.status.error }]}>Clear</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      ) : (
        <TouchableOpacity
          onPress={openCapture}
          disabled={locked}
          activeOpacity={0.7}
          style={sigStyles.placeholder}
         accessibilityRole="button">
          <Ionicons name="create-outline" size={18} color={colors.text.secondary} />
          <Text style={sigStyles.placeholderText}>
            {locked ? 'No signature' : 'Tap to sign'}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const makeSignatureStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  placeholder: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.light,
    borderStyle: 'dashed',
  },
  placeholderText: {
    ...typography.body,
    color: colors.text.secondary,
  },
  previewWrap: {
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    overflow: 'hidden',
  },
  preview: {
    width: '100%',
    height: 140,
    backgroundColor: colors.bg.card,
  },
  previewActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  previewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  previewBtnText: {
    ...typography.caption,
    color: colors.text.secondary,
  },
});

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  toggleLabel: {
    ...typography.bodySm,
    color: colors.text.primary,
    flex: 1,
    marginRight: spacing.md,
  },
  numberedItem: {
    flexDirection: 'row',
    marginBottom: spacing.md,
  },
  numberedContent: {
    flex: 1,
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    padding: spacing.lg,
  },
  circuitHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  circuitTitle: {
    ...typography.label,
    color: colors.text.primary,
  },
  circuitObsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  circuitObsText: {
    ...typography.caption,
    color: colors.text.secondary,
    flex: 1,
  },
  observationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  observationHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  codeSelector: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  codeSelectorItem: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border.default,
    backgroundColor: colors.bg.card,
  },
  codeSelectorText: {
    ...typography.caption,
    color: colors.text.secondary,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  addButtonText: {
    ...typography.labelSm,
    color: colors.text.primary,
  },
  conditionToggle: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  conditionOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: colors.border.default,
    backgroundColor: colors.bg.card,
  },
  conditionOptionSatisfactory: {
    borderColor: colors.status.success,
    backgroundColor: colors.statusBg.success,
  },
  conditionOptionUnsatisfactory: {
    borderColor: colors.status.error,
    backgroundColor: colors.statusBg.error,
  },
  conditionOptionText: {
    ...typography.bodySm,
    color: colors.text.secondary,
  },
});
