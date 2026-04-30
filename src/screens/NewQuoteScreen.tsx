import React, { useState, useMemo } from 'react';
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
import { useColors } from '../hooks/useColors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { HelpWalkthrough, ProfileAvatarButton, IconButton } from '../components/ui';
import type { HelpSlide } from '../components/ui';
import { useScrollToHideTabBar } from '../hooks/useScrollToHideTabBar';

const HELP_SLIDES: HelpSlide[] = [
  {
    icon: 'options',
    title: 'Choose an Option',
    subtitle: 'Show the work on camera, describe it by voice, or type the details — pick whichever is fastest for the job at hand.',
  },
  {
    icon: 'flash',
    title: 'AI Generates the Quote',
    subtitle: 'Your AI analyses the description using your trained pricing rules and generates a detailed quote with line items in seconds.',
  },
  {
    icon: 'send',
    title: 'Send to Your Customer',
    subtitle: 'Review the quote, tweak anything if needed, and share it with your customer to collect payment.',
  },
];

export default function NewQuoteScreen({ navigation }: { navigation: any }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  // SPT-92 — walkthrough no longer auto-pops on fresh signup. Manual
  // help button still triggers it via setShowHelp(true).
  const [showHelp, setShowHelp] = useState(false);
  const hideOnScroll = useScrollToHideTabBar();

  const handleDismissHelp = () => {
    setShowHelp(false);
  };

  const requestCameraAndMic = async (): Promise<boolean> => {
    const cam = await Camera.requestCameraPermissionsAsync();
    if (!cam.granted) {
      Alert.alert('Camera Required', 'TradePals needs camera access so the AI can see the electrical work.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Open Settings', onPress: () => Linking.openSettings() },
      ]);
      return false;
    }
    const mic = await Audio.requestPermissionsAsync();
    if (!mic.granted) {
      Alert.alert('Microphone Required', 'TradePals needs microphone access so you can speak with the AI.', [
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
      Alert.alert('Microphone Required', 'TradePals needs microphone access so you can describe the job.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Open Settings', onPress: () => Linking.openSettings() },
      ]);
      return false;
    }
    return true;
  };

  const handleLiveSession = async () => {
    const ok = await requestCameraAndMic();
    if (ok) navigation.navigate('LiveSession');
  };

  const handleVoiceQuote = async () => {
    const ok = await requestMic();
    if (ok) navigation.navigate('VoiceQuote');
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Fixed header — stays pinned above the scroll */}
      <View style={styles.fixedHeader}>
        <View style={styles.headerRow}>
          <ProfileAvatarButton />
          <View style={{ flex: 1 }} />
          <IconButton onPress={() => setShowHelp(true)} accessibilityLabel="Help">
            <Ionicons name="help-circle" size={20} color={colors.text.primary} />
          </IconButton>
        </View>
        <Text style={styles.pageTitle}>New Quote</Text>
        <Text style={styles.pageSubtitle}>
          Choose how you'd like to describe the work and get an instant quote
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        {...hideOnScroll}
      >
        {/* Voice Quote + Manual Quote — filled black icons */}
        <View style={styles.cardsRow}>
          <TouchableOpacity
            style={styles.cardHalf}
            onPress={handleVoiceQuote}
            activeOpacity={0.85}
          >
            <Ionicons name="mic" size={26} color={colors.text.primary} style={styles.cardIcon} />
            <Text style={styles.cardLightTitle}>Voice{'\n'}Quote</Text>
            <Text style={styles.cardLightDesc}>Describe by voice</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.cardHalf}
            onPress={() => navigation.navigate('ManualQuote')}
            activeOpacity={0.85}
          >
            <Ionicons name="create" size={26} color={colors.text.primary} style={styles.cardIcon} />
            <Text style={styles.cardLightTitle}>Manual{'\n'}Quote</Text>
            <Text style={styles.cardLightDesc}>Photos + text</Text>
          </TouchableOpacity>
        </View>

        {/* Full-width white card — Live Session */}
        <TouchableOpacity
          style={styles.cardLightFull}
          onPress={handleLiveSession}
          activeOpacity={0.85}
        >
          <Ionicons name="videocam" size={22} color={colors.text.primary} style={styles.cardIcon} />
          <Text style={styles.cardLightTitle}>Live Session</Text>
          <Text style={styles.cardLightDesc}>Point your camera at the job</Text>
          <View style={styles.betaBadge}>
            <Text style={styles.betaText}>Beta</Text>
          </View>
        </TouchableOpacity>

        {/* SPT-161 — AI-free authoring path. Sits below Live Session so
            the AI options are still the default look-at-this for new
            users; electricians who want full control discover it next. */}
        <TouchableOpacity
          style={styles.cardLightFull}
          onPress={() => navigation.navigate('ManualAuthoring')}
          activeOpacity={0.85}
        >
          <Ionicons name="pencil" size={22} color={colors.text.primary} style={styles.cardIcon} />
          <Text style={styles.cardLightTitle}>Write it yourself</Text>
          <Text style={styles.cardLightDesc}>
            Type or dictate every line — no AI pricing
          </Text>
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

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bg.screen,
  },
  fixedHeader: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
  },
  scrollContent: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxxl,
  },

  // Header row
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },

  // Title
  pageTitle: {
    ...typography.h1,
    color: colors.text.primary,
    marginBottom: spacing.sm,
  },
  pageSubtitle: {
    ...typography.body,
    color: colors.text.secondary,
    marginBottom: spacing.xl,
  },

  // Card grid
  cardsRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.md,
  },

  // Half-width white card (Voice Quote + Manual Quote row)
  // Matches the lead page card aesthetic: subtle shadow, hairline border,
  // radii.lg corners, spacing.lg padding.
  cardHalf: {
    flex: 1,
    backgroundColor: colors.bg.card,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: radii.lg,
    padding: spacing.lg,
    height: 170,
    justifyContent: 'flex-end',
    ...shadows.sm,
  },

  // Full-width white card (Live Session)
  cardLightFull: {
    backgroundColor: colors.bg.card,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: radii.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
    ...shadows.sm,
  },
  cardIcon: {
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
    backgroundColor: colors.payment,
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
});
