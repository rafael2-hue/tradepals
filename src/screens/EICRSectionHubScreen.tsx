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

  const handleReviewFullForm = () => {
    navigation.navigate('EICRReview', { certificate: cert });
  };

  const handleSectionTap = (sectionKey: string) => {
    navigation.navigate('EICRReview', { certificate: cert, scrollToSection: sectionKey });
  };

  const completedCount = SECTIONS.filter((s) => s.hasData(cert)).length;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.headerBar}>
        <TouchableOpacity onPress={handleBack} style={styles.backButton}>
          <Ionicons name="chevron-back" size={24} color={colors.accent} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{isEditing ? 'Edit EICR' : 'New EICR'}</Text>
        <TouchableOpacity onPress={saveDraft} style={styles.saveButton}>
          <Text style={styles.saveButtonText}>Save</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {/* Progress */}
        <View style={styles.progressRow}>
          <Text style={styles.progressText}>
            {completedCount} of {SECTIONS.length} sections started
          </Text>
          <View style={styles.progressBar}>
            <View style={[styles.progressFill, { width: `${(completedCount / SECTIONS.length) * 100}%` }]} />
          </View>
        </View>

        {/* Action buttons */}
        <View style={styles.actionRow}>
          <TouchableOpacity style={styles.voiceButton} onPress={handleFillAllVoice} activeOpacity={0.8}>
            <Ionicons name="mic" size={20} color={colors.white} />
            <Text style={styles.voiceButtonText}>Fill All via Voice</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.reviewButton} onPress={handleReviewFullForm} activeOpacity={0.8}>
            <Ionicons name="document-text-outline" size={20} color={colors.accent} />
            <Text style={styles.reviewButtonText}>Review Full Form</Text>
          </TouchableOpacity>
        </View>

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
                      size={22}
                      color={filled ? colors.white : colors.text.secondary}
                    />
                  </View>
                  {filled ? (
                    <Ionicons name="checkmark-circle" size={20} color={colors.status.success} />
                  ) : (
                    <Ionicons name="ellipse-outline" size={20} color={colors.text.tertiary} />
                  )}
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
    backgroundColor: colors.bg.grouped,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border.light,
    backgroundColor: colors.white,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: colors.text.primary,
  },
  saveButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'flex-end',
  },
  saveButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.accent,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  progressRow: {
    marginBottom: 16,
  },
  progressText: {
    fontSize: 13,
    color: colors.text.secondary,
    marginBottom: 6,
  },
  progressBar: {
    height: 6,
    backgroundColor: colors.border.light,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: 6,
    backgroundColor: colors.status.success,
    borderRadius: 3,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
  },
  voiceButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: colors.accent,
  },
  voiceButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.white,
  },
  reviewButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: colors.accent,
    backgroundColor: colors.white,
  },
  reviewButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.accent,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  card: {
    width: '47.5%',
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  cardFilled: {
    borderWidth: 1.5,
    borderColor: '#C8E6C9',
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.bg.grouped,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconCircleFilled: {
    backgroundColor: colors.status.success,
  },
  cardLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text.primary,
    lineHeight: 18,
  },
  cardCount: {
    fontSize: 12,
    color: colors.text.secondary,
    marginTop: 2,
  },
});
