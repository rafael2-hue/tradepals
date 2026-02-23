import React from 'react';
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
import { colors } from '../constants/colors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';

export default function NewQuoteScreen({ navigation }: { navigation: any }) {
  const handleStartSession = async () => {
    const cameraResult = await Camera.requestCameraPermissionsAsync();
    if (!cameraResult.granted) {
      Alert.alert(
        'Camera Required',
        'QuotePilot needs camera access so the AI can see your electrical work. Please enable it in Settings.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open Settings', onPress: () => Linking.openSettings() },
        ],
      );
      return;
    }

    const micResult = await Audio.requestPermissionsAsync();
    if (!micResult.granted) {
      Alert.alert(
        'Microphone Required',
        'QuotePilot needs microphone access so you can speak with the AI assistant. Please enable it in Settings.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open Settings', onPress: () => Linking.openSettings() },
        ],
      );
      return;
    }

    navigation.navigate('LiveSession');
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero section */}
        <View style={styles.heroSection}>
          <View style={styles.iconCircle}>
            <Ionicons name="camera-outline" size={32} color={colors.text.primary} />
          </View>

          <Text style={styles.title}>AI-Powered{'\n'}Quoting</Text>

          <Text style={styles.description}>
            Get an instant electrical quote by showing us the work through your camera and describing what you need.
          </Text>
        </View>

        {/* Steps */}
        <View style={styles.stepsSection}>
          <Text style={styles.stepsLabel}>HOW IT WORKS</Text>

          <View style={styles.stepRow}>
            <View style={styles.stepNumber}>
              <Text style={styles.stepNumberText}>1</Text>
            </View>
            <View style={styles.stepContent}>
              <Text style={styles.stepTitle}>Show the work</Text>
              <Text style={styles.stepText}>
                Point your camera at the electrical work
              </Text>
            </View>
          </View>

          <View style={styles.stepConnector} />

          <View style={styles.stepRow}>
            <View style={styles.stepNumber}>
              <Text style={styles.stepNumberText}>2</Text>
            </View>
            <View style={styles.stepContent}>
              <Text style={styles.stepTitle}>Describe your needs</Text>
              <Text style={styles.stepText}>
                Speak with the AI assistant about the job
              </Text>
            </View>
          </View>

          <View style={styles.stepConnector} />

          <View style={styles.stepRow}>
            <View style={styles.stepNumber}>
              <Text style={styles.stepNumberText}>3</Text>
            </View>
            <View style={styles.stepContent}>
              <Text style={styles.stepTitle}>Get your quote</Text>
              <Text style={styles.stepText}>
                Receive a detailed quote with pricing
              </Text>
            </View>
          </View>
        </View>

        {/* Info notice */}
        <View style={styles.infoBox}>
          <Ionicons
            name="information-circle-outline"
            size={18}
            color={colors.text.tertiary}
            style={styles.infoIcon}
          />
          <Text style={styles.infoText}>
            The AI will see your camera feed and listen to your voice in real time. You'll need to allow camera and microphone access.
          </Text>
        </View>

        {/* Primary CTA */}
        <TouchableOpacity
          style={styles.startButton}
          onPress={handleStartSession}
          activeOpacity={0.85}
        >
          <Ionicons name="videocam" size={20} color={colors.text.inverse} />
          <Text style={styles.startButtonText}>Start AI Quote</Text>
        </TouchableOpacity>

        {/* Divider */}
        <View style={styles.divider}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>or</Text>
          <View style={styles.dividerLine} />
        </View>

        {/* Secondary CTA */}
        <TouchableOpacity
          style={styles.manualButton}
          onPress={() => navigation.navigate('ManualQuote')}
          activeOpacity={0.85}
        >
          <Text style={styles.manualButtonText}>Submit Manually</Text>
        </TouchableOpacity>
        <Text style={styles.manualSubtext}>
          Upload photos and describe your issue
        </Text>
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
    paddingTop: spacing.xxxl,
    paddingBottom: spacing.xxxl,
  },

  // Hero
  heroSection: {
    alignItems: 'center',
    marginBottom: layout.sectionGap,
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.bg.input,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  title: {
    ...typography.display,
    color: colors.text.primary,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  description: {
    ...typography.body,
    color: colors.text.secondary,
    textAlign: 'center',
    maxWidth: 320,
  },

  // Steps
  stepsSection: {
    backgroundColor: colors.bg.input,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
    marginBottom: spacing.xl,
  },
  stepsLabel: {
    ...typography.overline,
    color: colors.text.tertiary,
    marginBottom: spacing.lg,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  stepNumber: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.lg,
    marginTop: 2,
  },
  stepNumberText: {
    ...typography.labelSm,
    color: colors.text.inverse,
  },
  stepContent: {
    flex: 1,
  },
  stepTitle: {
    ...typography.label,
    color: colors.text.primary,
    marginBottom: 2,
  },
  stepText: {
    ...typography.bodySm,
    color: colors.text.secondary,
  },
  stepConnector: {
    width: 1,
    height: 16,
    backgroundColor: colors.border.default,
    marginLeft: 16,
    marginVertical: spacing.xs,
  },

  // Info
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    padding: spacing.lg,
    marginBottom: layout.sectionGap,
  },
  infoIcon: {
    marginRight: spacing.sm,
    marginTop: 1,
  },
  infoText: {
    ...typography.caption,
    color: colors.text.tertiary,
    flex: 1,
  },

  // Primary button
  startButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primary,
    height: layout.buttonHeight,
    borderRadius: radii.md,
  },
  startButtonText: {
    ...typography.button,
    color: colors.text.inverse,
  },

  // Divider
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: spacing.xl,
  },
  dividerLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border.default,
  },
  dividerText: {
    marginHorizontal: spacing.lg,
    ...typography.caption,
    color: colors.text.tertiary,
  },

  // Secondary button
  manualButton: {
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.bg.screen,
    height: layout.buttonHeight,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  manualButtonText: {
    ...typography.button,
    color: colors.primary,
  },
  manualSubtext: {
    textAlign: 'center',
    ...typography.caption,
    color: colors.text.tertiary,
    marginTop: spacing.sm,
  },
});
