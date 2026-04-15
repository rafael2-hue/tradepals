import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Linking,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Camera } from 'expo-camera';
import { Audio } from 'expo-av';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors } from '../../constants/colors';
import { typography } from '../../constants/typography';
import { spacing, layout } from '../../constants/spacing';
import { radii } from '../../constants/radii';
import { shadows } from '../../constants/shadows';
import { useGuest } from '../../contexts/GuestContext';
import { HelpWalkthrough } from '../../components/ui';
import type { HelpSlide } from '../../components/ui';

const CUSTOMER_QUOTE_HELP_KEY = 'customer_quote_help_onboarded';

const HELP_SLIDES: HelpSlide[] = [
  {
    icon: 'options',
    title: 'Choose an Option',
    subtitle: 'Speak, type, or show us the work — pick whichever way is easiest to describe what you need done.',
  },
  {
    icon: 'flash',
    title: 'AI Generates Your Quote',
    subtitle: 'Our AI analyses your description and creates a detailed quote with pricing in seconds.',
  },
  {
    icon: 'card',
    title: 'Book Your Electrician',
    subtitle: 'Happy with the quote? Book your electrician and pay when the job is done.',
  },
];

export default function CustomerQuoteChoiceScreen({ navigation }: { navigation: any }) {
  const { electrician } = useGuest();
  const [showHelp, setShowHelp] = useState(false);

  const initial = electrician?.business_name?.charAt(0)?.toUpperCase() || 'E';

  // Auto-show help on first visit
  useEffect(() => {
    AsyncStorage.getItem(CUSTOMER_QUOTE_HELP_KEY).then((val) => {
      if (!val) setShowHelp(true);
    });
  }, []);

  const handleDismissHelp = () => {
    AsyncStorage.setItem(CUSTOMER_QUOTE_HELP_KEY, 'true');
    setShowHelp(false);
  };

  const requestCameraAndMic = async (): Promise<boolean> => {
    const cam = await Camera.requestCameraPermissionsAsync();
    if (!cam.granted) {
      Alert.alert('Camera Required', 'We need camera access so the AI can see your electrical work.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Open Settings', onPress: () => Linking.openSettings() },
      ]);
      return false;
    }
    const mic = await Audio.requestPermissionsAsync();
    if (!mic.granted) {
      Alert.alert('Microphone Required', 'We need microphone access so you can speak with the AI.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Open Settings', onPress: () => Linking.openSettings() },
      ]);
      return false;
    }
    return true;
  };

  const requestMic = async (): Promise<boolean> => {
    const mic = await Audio.requestPermissionsAsync();
    if (!mic.granted) {
      Alert.alert('Microphone Required', 'We need microphone access so you can describe your situation.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Open Settings', onPress: () => Linking.openSettings() },
      ]);
      return false;
    }
    return true;
  };

  const handleShowTheWork = async () => {
    const ok = await requestCameraAndMic();
    if (ok) navigation.navigate('LiveSession');
  };

  const handleSpeakToQuote = async () => {
    const ok = await requestMic();
    if (ok) navigation.navigate('CustomerVoiceQuote');
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header row: back + help */}
        <View style={styles.headerRow}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backButton}
            activeOpacity={0.7}
          >
            <Ionicons name="chevron-back" size={24} color={colors.text.primary} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setShowHelp(true)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="help-circle-outline" size={24} color={colors.text.tertiary} />
          </TouchableOpacity>
        </View>

        {/* Electrician badge */}
        <View style={styles.electricianBadge}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initial}</Text>
          </View>
          <View style={styles.electricianInfo}>
            <Text style={styles.businessName} numberOfLines={1}>
              {electrician?.business_name}
            </Text>
            {electrician?.service_area ? (
              <Text style={styles.serviceArea} numberOfLines={1}>{electrician.service_area}</Text>
            ) : null}
          </View>
        </View>

        {/* Title */}
        <Text style={styles.pageTitle}>Get a Quote</Text>
        <Text style={styles.pageSubtitle}>
          Choose how you'd like to describe the work and get an instant quote
        </Text>

        {/* ─── Option cards ─── */}

        {/* Speak + Type row — onyx accent cards */}
        <View style={styles.cardsRow}>
          <TouchableOpacity
            style={styles.cardAccent}
            onPress={handleSpeakToQuote}
            activeOpacity={0.85}
          >
            <View style={styles.iconAccent}>
              <Ionicons name="sparkles" size={24} color={colors.white} />
            </View>
            <Text style={styles.cardAccentTitle}>Speak to{'\n'}Get a Quote</Text>
            <Text style={styles.cardAccentDesc}>Describe your situation by voice</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.cardAccent}
            onPress={() => navigation.navigate('ManualQuote')}
            activeOpacity={0.85}
          >
            <View style={styles.iconAccent}>
              <Ionicons name="create-outline" size={24} color={colors.white} />
            </View>
            <Text style={styles.cardAccentTitle}>Type to{'\n'}Get a Quote</Text>
            <Text style={styles.cardAccentDesc}>Write what you need done</Text>
          </TouchableOpacity>
        </View>

        {/* Full-width white card — Show the Work */}
        <TouchableOpacity
          style={styles.cardLightFull}
          onPress={handleShowTheWork}
          activeOpacity={0.85}
        >
          <View style={styles.iconLight}>
            <Ionicons name="videocam" size={24} color={colors.text.primary} />
          </View>
          <Text style={styles.cardLightTitle}>Show the Work</Text>
          <Text style={styles.cardLightDesc}>Point your camera at the job</Text>
          <View style={styles.betaBadge}>
            <Text style={styles.betaText}>Beta</Text>
          </View>
        </TouchableOpacity>
      </ScrollView>

      <HelpWalkthrough
        visible={showHelp}
        onDismiss={handleDismissHelp}
        slides={HELP_SLIDES}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bg.screen,
  },
  scrollContent: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxxl,
  },

  // ─── Header row ───
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  backButton: {
    padding: spacing.xs,
    marginLeft: -spacing.xs,
  },

  // ─── Electrician badge ───
  electricianBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    ...typography.h3,
    color: colors.white,
  },
  electricianInfo: {
    flex: 1,
  },
  businessName: {
    ...typography.label,
    color: colors.text.primary,
  },
  serviceArea: {
    ...typography.caption,
    color: colors.text.tertiary,
    marginTop: 2,
  },

  // ─── Title ───
  pageTitle: {
    ...typography.display,
    color: colors.text.primary,
    marginBottom: spacing.sm,
  },
  pageSubtitle: {
    ...typography.body,
    color: colors.text.secondary,
    marginBottom: spacing.xxl,
  },

  // ─── Card grid ───
  cardsRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.md,
  },

  // Full-width white card (Show the Work)
  cardLightFull: {
    backgroundColor: colors.bg.card,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: radii.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
    ...shadows.md,
  },
  iconLight: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    backgroundColor: colors.bg.input,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  cardLightTitle: {
    ...typography.h3,
    color: colors.text.primary,
    marginBottom: spacing.xs,
  },
  cardLightDesc: {
    ...typography.caption,
    color: colors.text.tertiary,
  },
  betaBadge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primary,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    marginTop: spacing.sm,
  },
  betaText: {
    ...typography.caption,
    color: colors.white,
    fontFamily: typography.label.fontFamily,
    fontSize: 11,
  },

  // Onyx accent cards
  cardAccent: {
    flex: 1,
    backgroundColor: colors.accent,
    borderRadius: radii.lg,
    padding: spacing.lg,
    height: 170,
    justifyContent: 'flex-end',
    ...shadows.lg,
  },
  iconAccent: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    backgroundColor: 'rgba(255,255,255,0.25)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  cardAccentTitle: {
    ...typography.h3,
    color: colors.white,
    marginBottom: spacing.xs,
  },
  cardAccentDesc: {
    ...typography.caption,
    color: 'rgba(255,255,255,0.8)',
  },
});
