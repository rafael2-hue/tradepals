import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { colors } from '../constants/colors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { EICRCertificate } from '../types/eicr';
import { saveEICRCertificate } from '../lib/eicr-storage';
import { useAuth } from '../contexts/AuthContext';

type SectionDef = {
  key: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  hasData: (cert: EICRCertificate) => boolean;
};

const SECTIONS: SectionDef[] = [
  { key: 'certificate', label: 'Certificate', icon: 'document-text', hasData: (c) => !!c.certificateNumber },
  { key: 'installation', label: 'Installation', icon: 'home', hasData: (c) => !!c.installationAddress },
  { key: 'extent', label: 'Extent & Limits', icon: 'resize', hasData: (c) => !!c.extentOfInstallation },
  { key: 'history', label: 'History', icon: 'time', hasData: (c) => !!c.estimatedAgeOfWiring },
  { key: 'client', label: 'Client', icon: 'person', hasData: (c) => !!c.clientName },
  { key: 'contractor', label: 'Contractor', icon: 'construct', hasData: (c) => !!c.contractorName },
  { key: 'supply', label: 'Supply', icon: 'flash', hasData: (c) => !!c.supplyType },
  { key: 'confirmations', label: 'Confirmations', icon: 'checkmark-circle', hasData: (c) => c.supplyPolarityConfirmed === true },
  { key: 'earthing', label: 'Earthing', icon: 'globe', hasData: (c) => !!c.earthingType },
  { key: 'consumer_unit', label: 'Consumer Unit', icon: 'grid', hasData: (c) => !!c.consumerUnitLocation },
  { key: 'main_switch', label: 'Main Switch & RCD', icon: 'toggle', hasData: (c) => !!c.mainSwitchLocation },
  { key: 'circuits', label: 'Circuits', icon: 'git-branch', hasData: (c) => c.circuits.length > 0 },
  { key: 'observations', label: 'Observations', icon: 'alert-circle', hasData: (c) => c.observations.length > 0 },
  { key: 'inspection', label: 'Inspection Schedule', icon: 'clipboard', hasData: (c) => Object.keys(c.inspectionOutcomes || {}).length > 0 },
  { key: 'declaration', label: 'Declaration', icon: 'create', hasData: (c) => !!c.inspectorName },
  { key: 'overall', label: 'Overall Assessment', icon: 'shield-checkmark', hasData: (c) => !!c.overallCondition },
];

function generateId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function createBlankCertificate(): EICRCertificate {
  return {
    id: generateId(),
    electricianId: '',
    status: 'in_progress',
    createdAt: Date.now(),
    contractorName: '',
    clientName: '',
    installationAddress: '',
    dateOfInspection: '',
    reasonForInspection: '',
    circuits: [],
    observations: [],
    overallCondition: 'satisfactory',
    inspectionOutcomes: {},
  };
}

function getSectionCount(key: string, cert: EICRCertificate): string | undefined {
  if (key === 'circuits') return `${cert.circuits.length}`;
  if (key === 'observations') return `${cert.observations.length}`;
  return undefined;
}

export default function EICRSectionHubScreen({ navigation, route }: { navigation: any; route: any }) {
  const { user } = useAuth();
  const existingCert = route.params?.certificate as EICRCertificate | undefined;
  const [cert, setCert] = useState<EICRCertificate>(() => {
    if (existingCert) {
      return {
        ...existingCert,
        circuits: existingCert.circuits || [],
        observations: existingCert.observations || [],
        inspectionOutcomes: existingCert.inspectionOutcomes || {},
      };
    }
    return createBlankCertificate();
  });
  const [hasSaved, setHasSaved] = useState(!!existingCert);

  // When returning from EICRReview, pick up the updated certificate
  useFocusEffect(
    useCallback(() => {
      const updated = route.params?.updatedCertificate as EICRCertificate | undefined;
      if (updated) {
        setCert({
          ...updated,
          circuits: updated.circuits || [],
          observations: updated.observations || [],
          inspectionOutcomes: updated.inspectionOutcomes || {},
        });
        // Clear the param so it doesn't re-apply on next focus
        navigation.setParams({ updatedCertificate: undefined });
      }
    }, [route.params?.updatedCertificate]),
  );

  const isEditing = !!existingCert;

  const saveDraft = async () => {
    if (!user?.id) return;
    try {
      const toSave: EICRCertificate = { ...cert, electricianId: user.id };
      await saveEICRCertificate(toSave, user.id);
      setHasSaved(true);
    } catch {
      // silent — best-effort save
    }
  };

  const handleBack = async () => {
    // Save draft before leaving if there's any data
    if (user?.id) {
      await saveDraft();
    }
    navigation.goBack();
  };

  const handleFillAllVoice = () => {
    navigation.navigate('EICRSession', { certificate: cert });
  };

  const handleScanCamera = () => {
    navigation.navigate('EICRCameraScan', { certificate: cert });
  };

  const handleSectionScan = (sectionKey: string) => {
    navigation.navigate('EICRCameraScan', { certificate: cert, targetSection: sectionKey });
  };

  const handleReviewFullForm = () => {
    navigation.navigate('EICRReview', { certificate: cert });
  };

  const handleSectionTap = (sectionKey: string) => {
    navigation.navigate('EICRReview', { certificate: cert, scrollToSection: sectionKey });
  };

  const completedCount = SECTIONS.filter((s) => s.hasData(cert)).length;
  const progressPercent = (completedCount / SECTIONS.length) * 100;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.headerBar}>
        <TouchableOpacity onPress={handleBack} style={styles.backButton} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Ionicons name="chevron-back" size={22} color={colors.text.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{isEditing ? 'Edit EICR' : 'New EICR'}</Text>
        <TouchableOpacity onPress={saveDraft} style={styles.saveButton}>
          <Text style={styles.saveButtonText}>Save</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Progress */}
        <View style={styles.progressRow}>
          <View style={styles.progressBarOuter}>
            <View style={[styles.progressFill, { width: `${progressPercent}%` }]} />
          </View>
          <Text style={styles.progressText}>
            {completedCount} of {SECTIONS.length} sections
          </Text>
        </View>

        {/* Action buttons */}
        <View style={styles.actionRow}>
          <TouchableOpacity style={styles.primaryButton} onPress={handleFillAllVoice} activeOpacity={0.8}>
            <Ionicons name="mic" size={18} color={colors.white} />
            <Text style={styles.primaryButtonText}>Fill via Voice</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.primaryButton} onPress={handleScanCamera} activeOpacity={0.8}>
            <Ionicons name="camera" size={18} color={colors.white} />
            <Text style={styles.primaryButtonText}>Scan Camera</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.secondaryButton} onPress={handleReviewFullForm} activeOpacity={0.8}>
          <Ionicons name="document-text-outline" size={18} color={colors.text.primary} />
          <Text style={styles.secondaryButtonText}>Review Full Form</Text>
        </TouchableOpacity>

        {/* Section Cards Grid */}
        <View style={styles.grid}>
          {SECTIONS.map((section) => {
            const filled = section.hasData(cert);
            const count = getSectionCount(section.key, cert);

            return (
              <TouchableOpacity
                key={section.key}
                style={[styles.card, filled && styles.cardFilled]}
                onPress={() => handleSectionTap(section.key)}
                activeOpacity={0.7}
              >
                <View style={styles.cardTop}>
                  <View style={[styles.iconCircle, filled && styles.iconCircleFilled]}>
                    <Ionicons
                      name={section.icon}
                      size={20}
                      color={filled ? colors.white : colors.text.secondary}
                    />
                  </View>
                  <View style={styles.cardTopRight}>
                    <TouchableOpacity
                      onPress={(e) => {
                        e.stopPropagation();
                        handleSectionScan(section.key);
                      }}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Ionicons name="camera-outline" size={16} color={colors.text.tertiary} />
                    </TouchableOpacity>
                    {filled ? (
                      <Ionicons name="checkmark-circle" size={18} color={colors.status.success} />
                    ) : (
                      <View style={styles.emptyCircle} />
                    )}
                  </View>
                </View>
                <Text style={styles.cardLabel} numberOfLines={2}>
                  {section.label}
                </Text>
                {count && count !== '0' ? (
                  <Text style={styles.cardCount}>{count} item{count !== '1' ? 's' : ''}</Text>
                ) : null}
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg.screen,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: layout.screenPadding,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border.default,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  headerTitle: {
    ...typography.h3,
    color: colors.text.primary,
  },
  saveButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'flex-end',
  },
  saveButtonText: {
    ...typography.labelSm,
    color: colors.text.primary,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: layout.screenPadding,
    paddingBottom: spacing.xxxl,
  },

  // Progress
  progressRow: {
    marginBottom: spacing.xl,
  },
  progressBarOuter: {
    height: 4,
    backgroundColor: colors.border.light,
    borderRadius: 2,
    overflow: 'hidden',
    marginBottom: spacing.sm,
  },
  progressFill: {
    height: 4,
    backgroundColor: colors.primary,
    borderRadius: 2,
  },
  progressText: {
    ...typography.caption,
    color: colors.text.tertiary,
  },

  // Action buttons
  actionRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  primaryButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    height: layout.buttonHeight,
    borderRadius: radii.md,
    backgroundColor: colors.primary,
  },
  primaryButtonText: {
    ...typography.button,
    color: colors.white,
  },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    height: layout.buttonHeight,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: colors.border.default,
    backgroundColor: colors.bg.card,
    marginBottom: layout.sectionGap,
  },
  secondaryButtonText: {
    ...typography.button,
    color: colors.text.primary,
  },

  // Grid
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  card: {
    width: '47.5%',
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border.default,
  },
  cardFilled: {
    borderColor: colors.status.success,
    backgroundColor: colors.statusBg.success,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  cardTopRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.bg.input,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconCircleFilled: {
    backgroundColor: colors.primary,
  },
  emptyCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: colors.border.default,
  },
  cardLabel: {
    ...typography.labelSm,
    color: colors.text.primary,
    lineHeight: 18,
  },
  cardCount: {
    ...typography.caption,
    color: colors.text.tertiary,
    marginTop: 2,
  },
});
