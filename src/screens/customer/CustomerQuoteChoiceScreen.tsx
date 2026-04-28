import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Linking,
  ScrollView,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Camera } from 'expo-camera';
import { Audio } from 'expo-av';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing, layout } from '../../constants/spacing';
import { radii } from '../../constants/radii';
import { shadows } from '../../constants/shadows';
import { useGuest } from '../../contexts/GuestContext';
import { HelpWalkthrough, IconButton } from '../../components/ui';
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
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { electrician, loadElectricianBySlug } = useGuest();
  const [showHelp, setShowHelp] = useState(false);

  const initial = electrician?.business_name?.charAt(0)?.toUpperCase() || 'E';

  // SPT-51 — when the electrician changes their profile photo, the customer
  // side used to keep showing the stale cached value (or just the initial
  // letter). Re-fetch by slug whenever this screen is focused so the latest
  // logo_url and business details are always rendered.
  useFocusEffect(
    useCallback(() => {
      if (electrician?.slug) {
        loadElectricianBySlug(electrician.slug);
      }
    }, [electrician?.slug, loadElectricianBySlug]),
  );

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
        {/* Header row: back + help — both use the shared IconButton shell
            (white circle + hairline border + soft shadow, SPT-52). */}
        <View style={styles.headerRow}>
          <IconButton onPress={() => navigation.goBack()} accessibilityLabel="Go back">
            <Ionicons name="chevron-back" size={22} color={colors.text.primary} />
          </IconButton>
          <IconButton onPress={() => setShowHelp(true)} accessibilityLabel="Help">
            <Ionicons name="help-circle" size={20} color={colors.text.primary} />
          </IconButton>
        </View>

        {/* Electrician badge */}
        <View style={styles.electricianBadge}>
          {/* SPT-51 — show the electrician's uploaded logo when available;
              fall back to the coloured-initial circle if none is set. */}
          {electrician?.logo_url ? (
            <Image
              source={{ uri: electrician.logo_url }}
              style={styles.avatarImage}
            />
          ) : (
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initial}</Text>
            </View>
          )}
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

        {/* ─── Option cards — matching electrician NewQuoteScreen ─── */}

        <View style={styles.cardsRow}>
          <TouchableOpacity
            style={styles.cardHalf}
            onPress={handleSpeakToQuote}
            activeOpacity={0.85}
          >
            <Ionicons name="mic" size={26} color={colors.text.primary} style={styles.cardIcon} />
            <Text style={styles.cardTitle}>Voice{'\n'}Quote</Text>
            <Text style={styles.cardDesc}>Describe by voice</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.cardHalf}
            onPress={() => navigation.navigate('ManualQuote')}
            activeOpacity={0.85}
          >
            <Ionicons name="create" size={26} color={colors.text.primary} style={styles.cardIcon} />
            <Text style={styles.cardTitle}>Manual{'\n'}Quote</Text>
            <Text style={styles.cardDesc}>Photos + text</Text>
          </TouchableOpacity>
        </View>

        {/* Full-width white card — Show the Work */}
        <TouchableOpacity
          style={styles.cardFull}
          onPress={handleShowTheWork}
          activeOpacity={0.85}
        >
          <Ionicons name="videocam" size={22} color={colors.text.primary} style={styles.cardIcon} />
          <Text style={styles.cardTitle}>Live Session</Text>
          <Text style={styles.cardDesc}>Point your camera at the job</Text>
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
  avatarImage: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.bg.card,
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

  // Half-width white card — matches electrician NewQuoteScreen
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
  // Full-width white card
  cardFull: {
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
  cardTitle: {
    ...typography.h3,
    color: colors.text.primary,
    marginBottom: spacing.xs,
  },
  cardDesc: {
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
