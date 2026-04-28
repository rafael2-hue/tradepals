import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing, layout } from '../../constants/spacing';
import { radii } from '../../constants/radii';
import { shadows } from '../../constants/shadows';
import { TAB_BAR_DEFAULT_STYLE } from '../../constants/navigation';
import {
  SECTION_LABELS,
  CAMERA_ELIGIBLE_SECTIONS,
  CAMERA_INSTRUCTIONS,
} from '../../constants/eicr-fields';
import { extractFieldsFromPhoto } from '../../lib/eicr-camera-extract';
import { EICRCertificate } from '../../types/eicr';
import { ScreenContainer, ScreenHeader } from '../../components/ui';

const SECTION_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  supply: 'flash',
  earthing: 'globe',
  consumer_unit: 'grid',
  main_switch: 'toggle',
};

const ELIGIBLE_SECTIONS = Array.from(CAMERA_ELIGIBLE_SECTIONS);

export default function EICRCameraScanScreen({
  navigation,
  route,
}: {
  navigation: any;
  route: any;
}) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const certificate = route.params?.certificate as EICRCertificate;
  const targetSection = route.params?.targetSection as string | undefined;

  const [extracting, setExtracting] = useState(false);

  // Hide the bottom tab bar while on this screen
  useEffect(() => {
    const parent = navigation.getParent?.();
    if (parent) {
      parent.setOptions({ tabBarStyle: { display: 'none' } });
      return () => {
        parent.setOptions({ tabBarStyle: TAB_BAR_DEFAULT_STYLE });
      };
    }
  }, [navigation]);

  // If called with a specific targetSection, go straight to camera
  useEffect(() => {
    if (targetSection && CAMERA_ELIGIBLE_SECTIONS.has(targetSection)) {
      launchCameraForSection(targetSection);
    }
  }, []);

  const launchCameraForSection = async (sectionKey: string) => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Camera Required', 'Camera permission is needed to scan certificate sections.');
        if (targetSection) navigation.goBack();
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: 'images',
        quality: 0.8,
        base64: true,
      });

      if (result.canceled || !result.assets?.[0]?.base64) {
        // User cancelled — if we came with targetSection, go back
        if (targetSection) navigation.goBack();
        return;
      }

      setExtracting(true);
      const extracted = await extractFieldsFromPhoto(result.assets[0].base64, sectionKey);
      setExtracting(false);

      if (Object.keys(extracted).length === 0) {
        Alert.alert(
          'No Fields Found',
          'Could not extract any values from the photo. Try again with a clearer photo.',
        );
        return;
      }

      navigation.navigate('EICRFieldFill', {
        certificate,
        mode: 'camera',
        targetSection: sectionKey,
        cameraResults: extracted,
      });
    } catch (e: any) {
      setExtracting(false);
      Alert.alert('Error', e?.message || 'Failed to process photo');
    }
  };

  // Extracting overlay
  if (extracting) {
    return (
      <ScreenContainer scroll={false} padded={false} edges={['top']}>
        <View style={styles.extractingContainer}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={styles.extractingText}>Extracting details...</Text>
          <Text style={styles.extractingSubtext}>
            Analysing photo for field values
          </Text>
        </View>
      </ScreenContainer>
    );
  }

  // Section picker — show the 4 camera-eligible sections
  return (
    <ScreenContainer scroll={false} padded={false} edges={['top']}>
      <ScreenHeader title="Camera Scan" onBack={() => navigation.goBack()} />

      <View style={styles.content}>
        <Text style={styles.heading}>What are you photographing?</Text>
        <Text style={styles.subheading}>
          Take a photo of the label plate or panel and we'll extract the details automatically.
        </Text>

        <View style={styles.cards}>
          {ELIGIBLE_SECTIONS.map((sectionKey) => (
            <TouchableOpacity
              key={sectionKey}
              style={styles.card}
              activeOpacity={0.7}
              onPress={() => launchCameraForSection(sectionKey)}
            >
              <View style={styles.cardIconCircle}>
                <Ionicons
                  name={SECTION_ICONS[sectionKey] || 'camera'}
                  size={24}
                  color={colors.white}
                />
              </View>
              <View style={styles.cardText}>
                <Text style={styles.cardTitle}>
                  {SECTION_LABELS[sectionKey] || sectionKey}
                </Text>
                <Text style={styles.cardDesc} numberOfLines={2}>
                  {CAMERA_INSTRUCTIONS[sectionKey]}
                </Text>
              </View>
              <Ionicons name="camera-outline" size={20} color={colors.text.tertiary} />
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </ScreenContainer>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  content: {
    flex: 1,
    padding: layout.screenPadding,
  },
  heading: {
    ...typography.h2,
    color: colors.text.primary,
    marginBottom: spacing.sm,
  },
  subheading: {
    ...typography.body,
    color: colors.text.secondary,
    lineHeight: 24,
    marginBottom: spacing.xl,
  },
  cards: {
    gap: spacing.md,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border.default,
    padding: spacing.lg,
    ...shadows.sm,
  },
  cardIconCircle: {
    width: 48,
    height: 48,
    borderRadius: radii.pill,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.lg,
  },
  cardText: {
    flex: 1,
    marginRight: spacing.md,
  },
  cardTitle: {
    ...typography.label,
    color: colors.text.primary,
    marginBottom: 2,
  },
  cardDesc: {
    ...typography.caption,
    color: colors.text.tertiary,
    lineHeight: 18,
  },
  extractingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xxl,
  },
  extractingText: {
    ...typography.h3,
    color: colors.text.primary,
    marginTop: spacing.xl,
  },
  extractingSubtext: {
    ...typography.body,
    color: colors.text.secondary,
    marginTop: spacing.sm,
  },
});
