import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Camera } from 'expo-camera';
import { Audio } from 'expo-av';
import { colors } from '../constants/colors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { useGuest } from '../contexts/GuestContext';

export default function CustomerQuoteChoiceScreen({ navigation }: { navigation: any }) {
  const { electrician } = useGuest();

  const handleStartLiveSession = async () => {
    const cameraResult = await Camera.requestCameraPermissionsAsync();
    if (!cameraResult.granted) return;

    const micResult = await Audio.requestPermissionsAsync();
    if (!micResult.granted) return;

    navigation.navigate('LiveSession');
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Back button */}
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Ionicons name="chevron-back" size={24} color={colors.text.primary} />
        </TouchableOpacity>

        {/* Electrician badge */}
        <View style={styles.electricianBadge}>
          <View style={styles.electricianAvatar}>
            <Text style={styles.electricianInitial}>
              {electrician?.business_name?.charAt(0)?.toUpperCase() || 'E'}
            </Text>
          </View>
          <View style={styles.electricianInfo}>
            <Text style={styles.electricianName}>{electrician?.business_name}</Text>
            {electrician?.service_area && (
              <Text style={styles.electricianArea}>{electrician.service_area}</Text>
            )}
          </View>
        </View>

        {/* Heading */}
        <Text style={styles.title}>How would you like{'\n'}to get your quote?</Text>
        <Text style={styles.subtitle}>
          Choose the method that works best for you. Both give you a detailed, itemised quote.
        </Text>

        {/* Live AI option - Primary */}
        <TouchableOpacity
          style={styles.optionCardPrimary}
          onPress={handleStartLiveSession}
          activeOpacity={0.85}
        >
          <View style={styles.optionHeader}>
            <View style={styles.optionIconPrimary}>
              <Ionicons name="videocam" size={24} color={colors.text.inverse} />
            </View>
            <View style={styles.recommendedTag}>
              <Text style={styles.recommendedTagText}>RECOMMENDED</Text>
            </View>
          </View>
          <Text style={styles.optionTitlePrimary}>Live AI Session</Text>
          <Text style={styles.optionDescPrimary}>
            Point your camera at the work and talk to the AI assistant in real time
          </Text>
          <View style={styles.optionArrowRow}>
            <Text style={styles.optionActionText}>Start session</Text>
            <Ionicons name="arrow-forward" size={16} color={colors.text.inverse} />
          </View>
        </TouchableOpacity>

        {/* Upload photos option - Secondary */}
        <TouchableOpacity
          style={styles.optionCardSecondary}
          onPress={() => navigation.navigate('ManualQuote')}
          activeOpacity={0.85}
        >
          <View style={styles.optionHeaderSecondary}>
            <View style={styles.optionIconSecondary}>
              <Ionicons name="images" size={24} color={colors.text.primary} />
            </View>
          </View>
          <Text style={styles.optionTitleSecondary}>Upload Photos</Text>
          <Text style={styles.optionDescSecondary}>
            Upload photos and describe the work in text -- great for when you can't be on camera
          </Text>
          <View style={styles.optionArrowRowSecondary}>
            <Text style={styles.optionActionTextSecondary}>Upload photos</Text>
            <Ionicons name="arrow-forward" size={16} color={colors.text.primary} />
          </View>
        </TouchableOpacity>

        {/* Trust row */}
        <View style={styles.trustRow}>
          <View style={styles.trustIconCircle}>
            <Ionicons name="shield-checkmark" size={14} color={colors.status.success} />
          </View>
          <Text style={styles.trustText}>
            Your camera feed is processed in real time and never stored
          </Text>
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
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.xxxl,
  },

  // Back
  backButton: {
    marginTop: spacing.sm,
    marginBottom: spacing.xl,
    width: 40,
    height: 40,
    borderRadius: radii.sm,
    backgroundColor: colors.bg.input,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Electrician badge
  electricianBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.bg.input,
    paddingVertical: spacing.lg,
    paddingHorizontal: layout.cardPadding,
    borderRadius: radii.md,
    marginBottom: layout.sectionGap,
  },
  electricianAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  electricianInitial: {
    ...typography.h3,
    color: colors.text.inverse,
  },
  electricianInfo: {
    flex: 1,
  },
  electricianName: {
    ...typography.label,
    color: colors.text.primary,
  },
  electricianArea: {
    ...typography.caption,
    color: colors.text.secondary,
    marginTop: 2,
  },

  // Heading
  title: {
    ...typography.displaySm,
    color: colors.text.primary,
    marginBottom: spacing.sm,
  },
  subtitle: {
    ...typography.body,
    color: colors.text.secondary,
    marginBottom: layout.sectionGap,
  },

  // Primary option card (dark)
  optionCardPrimary: {
    backgroundColor: colors.primary,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
    marginBottom: spacing.lg,
  },
  optionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  optionIconPrimary: {
    width: 48,
    height: 48,
    borderRadius: radii.md,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  recommendedTag: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.xs,
  },
  recommendedTagText: {
    ...typography.overline,
    color: colors.text.inverse,
    fontSize: 10,
  },
  optionTitlePrimary: {
    ...typography.h2,
    color: colors.text.inverse,
    marginBottom: spacing.xs,
  },
  optionDescPrimary: {
    ...typography.bodySm,
    color: 'rgba(255, 255, 255, 0.7)',
    marginBottom: spacing.lg,
  },
  optionArrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  optionActionText: {
    ...typography.labelSm,
    color: colors.text.inverse,
  },

  // Secondary option card (light)
  optionCardSecondary: {
    backgroundColor: colors.bg.screen,
    borderWidth: 1.5,
    borderColor: colors.border.default,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
    marginBottom: spacing.xl,
  },
  optionHeaderSecondary: {
    marginBottom: spacing.lg,
  },
  optionIconSecondary: {
    width: 48,
    height: 48,
    borderRadius: radii.md,
    backgroundColor: colors.bg.input,
    justifyContent: 'center',
    alignItems: 'center',
  },
  optionTitleSecondary: {
    ...typography.h2,
    color: colors.text.primary,
    marginBottom: spacing.xs,
  },
  optionDescSecondary: {
    ...typography.bodySm,
    color: colors.text.secondary,
    marginBottom: spacing.lg,
  },
  optionArrowRowSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  optionActionTextSecondary: {
    ...typography.labelSm,
    color: colors.text.primary,
  },

  // Trust
  trustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  trustIconCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.statusBg.success,
    justifyContent: 'center',
    alignItems: 'center',
  },
  trustText: {
    ...typography.caption,
    color: colors.text.tertiary,
  },
});
