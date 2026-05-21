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
import { ProfileAvatarButton } from '../components/ui';
import { useScrollToHideTabBar } from '../hooks/useScrollToHideTabBar';

// SPT-219 — HELP_SLIDES moved to SettingsScreen as the canonical
// walkthrough deck; the per-screen help button + modal are gone.

export default function NewQuoteScreen({ navigation }: { navigation: any }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  // SPT-219 — per-screen help button + walkthrough removed.
  // Walkthrough now lives in Settings → App walkthrough.
  const hideOnScroll = useScrollToHideTabBar();

  const requestCameraAndMic = async (): Promise<boolean> => {
    const cam = await Camera.requestCameraPermissionsAsync();
    if (!cam.granted) {
      Alert.alert('Camera Required', 'Camera access lets the AI see the work.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Open Settings', onPress: () => Linking.openSettings() },
      ]);
      return false;
    }
    const mic = await Audio.requestPermissionsAsync();
    if (!mic.granted) {
      Alert.alert('Microphone Required', 'Mic access lets you speak with the AI.', [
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
        </View>
        <Text style={styles.pageTitle}>New Quote</Text>
        <Text style={styles.pageSubtitle}>
          Pick how to describe the work for an instant quote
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
         accessibilityRole="button">
          <Ionicons name="cash-outline" size={22} color={colors.text.primary} style={styles.cardIcon} />
          <Text style={styles.cardLightTitle}>Estimate</Text>
          <Text style={styles.cardLightDesc}>
            Rough price range — low if simple, higher for surprises
          </Text>
        </TouchableOpacity>

        {/* SPT-161 — AI-free authoring path, sits above Live Session so
            electricians who want full control find it before the camera
            session option. */}
        <TouchableOpacity
          style={styles.cardLightFull}
          onPress={() => navigation.navigate('ManualAuthoring')}
          activeOpacity={0.85}
         accessibilityRole="button">
          <Ionicons name="pencil" size={22} color={colors.text.primary} style={styles.cardIcon} />
          <Text style={styles.cardLightTitle}>Write it yourself</Text>
          <Text style={styles.cardLightDesc}>Type or dictate every line yourself</Text>
        </TouchableOpacity>

        {/* Full-width white card — Live Session */}
        <TouchableOpacity
          style={styles.cardLightFull}
          onPress={handleLiveSession}
          activeOpacity={0.85}
         accessibilityRole="button">
          <Ionicons name="videocam" size={22} color={colors.text.primary} style={styles.cardIcon} />
          <Text style={styles.cardLightTitle}>Live Session</Text>
          <Text style={styles.cardLightDesc}>Point your camera at the job</Text>
          <View style={styles.betaBadge}>
            <Text style={styles.betaText}>Beta</Text>
          </View>
        </TouchableOpacity>
      </ScrollView>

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
