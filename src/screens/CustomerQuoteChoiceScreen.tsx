import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Camera } from 'expo-camera';
import { Audio } from 'expo-av';
import { colors } from '../constants/colors';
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
      <View style={styles.content}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-back" size={24} color={colors.text.primary} />
        </TouchableOpacity>

        <View style={styles.electricianBadge}>
          <View style={styles.electricianIcon}>
            <Ionicons name="person" size={20} color={colors.accent} />
          </View>
          <View>
            <Text style={styles.electricianName}>{electrician?.business_name}</Text>
            {electrician?.service_area && (
              <Text style={styles.electricianArea}>{electrician.service_area}</Text>
            )}
          </View>
        </View>

        <Text style={styles.title}>How would you like to get your quote?</Text>
        <Text style={styles.subtitle}>
          Choose the method that works best for you. Both give you a detailed, itemised quote.
        </Text>

        <TouchableOpacity style={styles.optionCard} onPress={handleStartLiveSession}>
          <View style={styles.optionIconContainer}>
            <Ionicons name="videocam" size={28} color={colors.white} />
          </View>
          <View style={styles.optionTextContainer}>
            <Text style={styles.optionTitle}>Live AI Session</Text>
            <Text style={styles.optionDesc}>
              Point your camera at the work and talk to the AI assistant in real time
            </Text>
            <View style={styles.recommendedBadge}>
              <Ionicons name="star" size={12} color={colors.status.warning} />
              <Text style={styles.recommendedText}>Recommended — most accurate</Text>
            </View>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.text.tertiary} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.optionCard, styles.optionCardSecondary]}
          onPress={() => navigation.navigate('ManualQuote')}
        >
          <View style={[styles.optionIconContainer, styles.optionIconSecondary]}>
            <Ionicons name="images" size={28} color={colors.accent} />
          </View>
          <View style={styles.optionTextContainer}>
            <Text style={styles.optionTitle}>Upload Photos</Text>
            <Text style={styles.optionDesc}>
              Upload photos and describe the work in text — great for when you can't be on camera
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.text.tertiary} />
        </TouchableOpacity>

        <View style={styles.trustRow}>
          <Ionicons name="shield-checkmark" size={16} color={colors.status.success} />
          <Text style={styles.trustText}>
            Your camera feed is processed in real time and never stored
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg.primary,
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
  },
  backButton: {
    marginTop: 8,
    marginBottom: 16,
    width: 40,
    height: 40,
    justifyContent: 'center',
  },
  electricianBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.bg.grouped,
    padding: 14,
    borderRadius: 12,
    marginBottom: 28,
  },
  electricianIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: `${colors.accent}15`,
    justifyContent: 'center',
    alignItems: 'center',
  },
  electricianName: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text.primary,
  },
  electricianArea: {
    fontSize: 13,
    color: colors.text.secondary,
    marginTop: 2,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.text.primary,
    letterSpacing: -0.3,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    color: colors.text.secondary,
    lineHeight: 22,
    marginBottom: 28,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.bg.primary,
    borderWidth: 2,
    borderColor: colors.accent,
    borderRadius: 16,
    padding: 18,
    marginBottom: 14,
  },
  optionCardSecondary: {
    borderColor: colors.border.light,
  },
  optionIconContainer: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
  optionIconSecondary: {
    backgroundColor: `${colors.accent}12`,
  },
  optionTextContainer: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text.primary,
    marginBottom: 4,
  },
  optionDesc: {
    fontSize: 13,
    color: colors.text.secondary,
    lineHeight: 18,
  },
  recommendedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
  },
  recommendedText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.status.warning,
  },
  trustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    justifyContent: 'center',
    marginTop: 24,
  },
  trustText: {
    fontSize: 13,
    color: colors.text.secondary,
  },
});
