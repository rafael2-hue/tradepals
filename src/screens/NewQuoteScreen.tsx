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
import { colors } from '../constants/colors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { HelpWalkthrough } from '../components/ui';
import type { HelpSlide } from '../components/ui';

const NEW_QUOTE_HELP_KEY = 'new_quote_help_onboarded';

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
  const [showHelp, setShowHelp] = useState(false);

  // Auto-show help on first visit
  useEffect(() => {
    AsyncStorage.getItem(NEW_QUOTE_HELP_KEY).then((val) => {
      if (!val) setShowHelp(true);
    });
  }, []);

  const handleDismissHelp = () => {
    AsyncStorage.setItem(NEW_QUOTE_HELP_KEY, 'true');
    setShowHelp(false);
  };

  const requestCameraAndMic = async (): Promise<boolean> => {
    const cam = await Camera.requestCameraPermissionsAsync();
    if (!cam.granted) {
      Alert.alert('Camera Required', 'QuotePilot needs camera access so the AI can see the electrical work.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Open Settings', onPress: () => Linking.openSettings() },
      ]);
      return false;
    }
    const mic = await Audio.requestPermissionsAsync();
    if (!mic.granted) {
      Alert.alert('Microphone Required', 'QuotePilot needs microphone access so you can speak with the AI.', [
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
      Alert.alert('Microphone Required', 'QuotePilot needs microphone access so you can describe the job.', [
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
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header row: help only */}
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }} />
          <TouchableOpacity
            onPress={() => setShowHelp(true)}
            style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth, borderColor: '#E8EAE9', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.12, shadowRadius: 8, elevation: 3 }}
          >
            <Ionicons name="help-circle" size={20} color="#0E0E0C" />
          </TouchableOpacity>
        </View>

        {/* Title */}
        <Text style={styles.pageTitle}>New Quote</Text>
        <Text style={styles.pageSubtitle}>
          Choose how you'd like to describe the work and get an instant quote
        </Text>

        {/* Voice Quote + Manual Quote — white cards with tinted icon squares */}
        <View style={styles.cardsRow}>
          <TouchableOpacity
            style={styles.cardHalf}
            onPress={handleVoiceQuote}
            activeOpacity={0.85}
          >
            <View style={[styles.iconTinted, { backgroundColor: colors.statusBg.info }]}>
              <Ionicons name="mic" size={22} color={colors.payment} />
            </View>
            <Text style={styles.cardLightTitle}>Voice{'\n'}Quote</Text>
            <Text style={styles.cardLightDesc}>Describe by voice</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.cardHalf}
            onPress={() => navigation.navigate('ManualQuote')}
            activeOpacity={0.85}
          >
            <View style={[styles.iconTinted, { backgroundColor: colors.statusBg.warning }]}>
              <Ionicons name="create" size={22} color={colors.status.warning} />
            </View>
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
          <View style={[styles.iconTinted, { backgroundColor: colors.statusBg.success }]}>
            <Ionicons name="videocam" size={22} color={colors.status.success} />
          </View>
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

  // Header row
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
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
    marginBottom: spacing.xxl,
  },

  // Card grid
  cardsRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.md,
  },

  // Half-width white card (Voice Quote + Manual Quote row)
  cardHalf: {
    flex: 1,
    backgroundColor: colors.bg.card,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: radii.lg,
    padding: spacing.lg,
    height: 170,
    justifyContent: 'flex-end',
    ...shadows.md,
  },

  // Full-width white card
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
  iconTinted: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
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
});
