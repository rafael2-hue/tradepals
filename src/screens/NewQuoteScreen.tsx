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
    subtitle: 'Send a rough Estimate, write up each line yourself, or run a live camera session — pick whichever is fastest for the job at hand.',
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

  const handleLiveSession = async () => {
    const ok = await requestCameraAndMic();
    if (ok) navigation.navigate('LiveSession');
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
        {/* SPT-165 — Voice Quote folded into Estimate. The Estimate flow
            (formerly Manual Quote) supports both typing and dictating
            via the in-screen mic. */}
        <TouchableOpacity
          style={styles.cardLightFull}
          onPress={() => navigation.navigate('ManualQuote')}
          activeOpacity={0.85}
        >
          <Ionicons name="cash-outline" size={22} color={colors.text.primary} style={styles.cardIcon} />
          <Text style={styles.cardLightTitle}>Estimate</Text>
          <Text style={styles.cardLightDesc}>
            Send a rough price range — low end if it's straightforward, higher if surprises come up
          </Text>
        </TouchableOpacity>

        {/* SPT-161 — AI-free authoring path, sits above Live Session so
            electricians who want full control find it before the camera
            session option. */}
        <TouchableOpacity
          style={styles.cardLightFull}
          onPress={() => navigation.navigate('ManualAuthoring')}
          activeOpacity={0.85}
        >
          <Ionicons name="pencil" size={22} color={colors.text.primary} style={styles.cardIcon} />
          <Text style={styles.cardLightTitle}>Write it yourself</Text>
          <Text style={styles.cardLightDesc}>Type or dictate every line yourself</Text>
        </TouchableOpacity>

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

  // Full-width white card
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
