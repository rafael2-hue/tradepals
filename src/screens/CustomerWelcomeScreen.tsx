import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../constants/colors';
import { useGuest } from '../contexts/GuestContext';

export default function CustomerWelcomeScreen({ navigation }: { navigation: any }) {
  const { electrician, loading, error, loadElectricianBySlug } = useGuest();
  const [slug, setSlug] = useState('');

  const handleLookup = async () => {
    const trimmed = slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
    if (!trimmed) return;
    const found = await loadElectricianBySlug(trimmed);
    if (found) {
      navigation.navigate('CustomerQuoteChoice');
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.inner}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.header}>
          <View style={styles.logoCircle}>
            <Ionicons name="flash" size={32} color={colors.accent} />
          </View>
          <Text style={styles.brand}>QuotePilot</Text>
          <Text style={styles.tagline}>Get an instant quote for your electrical work</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Enter your electrician's code</Text>
          <Text style={styles.cardDesc}>
            Your electrician should have shared a link or code with you. Enter it below to get started.
          </Text>

          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              placeholder="e.g. dave-sparks"
              placeholderTextColor={colors.text.tertiary}
              value={slug}
              onChangeText={setSlug}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="go"
              onSubmitEditing={handleLookup}
            />
            <TouchableOpacity
              style={[styles.goButton, (!slug.trim() || loading) && styles.goButtonDisabled]}
              onPress={handleLookup}
              disabled={!slug.trim() || loading}
            >
              {loading ? (
                <ActivityIndicator size="small" color={colors.white} />
              ) : (
                <Ionicons name="arrow-forward" size={20} color={colors.white} />
              )}
            </TouchableOpacity>
          </View>

          {error && (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={16} color={colors.status.error} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}
        </View>

        <View style={styles.howItWorks}>
          <Text style={styles.howTitle}>How it works</Text>
          {[
            { icon: 'videocam-outline' as const, text: 'Show the AI your electrical work via camera' },
            { icon: 'document-text-outline' as const, text: 'Receive a detailed quote with pricing' },
            { icon: 'card-outline' as const, text: 'Pay a deposit to book the job' },
          ].map((step, index) => (
            <View key={index} style={styles.howRow}>
              <View style={styles.howIcon}>
                <Ionicons name={step.icon} size={20} color={colors.accent} />
              </View>
              <Text style={styles.howText}>{step.text}</Text>
            </View>
          ))}
        </View>

        <TouchableOpacity
          style={styles.electricianLink}
          onPress={() => navigation.navigate('ElectricianAuth')}
        >
          <Text style={styles.electricianLinkText}>
            Are you an electrician? <Text style={styles.electricianLinkBold}>Sign in here</Text>
          </Text>
        </TouchableOpacity>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg.primary,
  },
  inner: {
    flex: 1,
    paddingHorizontal: 24,
  },
  header: {
    alignItems: 'center',
    paddingTop: 32,
    marginBottom: 32,
  },
  logoCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: `${colors.accent}15`,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  brand: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.text.primary,
    letterSpacing: -0.5,
  },
  tagline: {
    fontSize: 16,
    color: colors.text.secondary,
    marginTop: 6,
    textAlign: 'center',
  },
  card: {
    backgroundColor: colors.bg.grouped,
    borderRadius: 16,
    padding: 20,
    marginBottom: 28,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text.primary,
    marginBottom: 6,
  },
  cardDesc: {
    fontSize: 14,
    color: colors.text.secondary,
    lineHeight: 20,
    marginBottom: 16,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 10,
  },
  input: {
    flex: 1,
    height: 48,
    backgroundColor: colors.white,
    borderRadius: 12,
    paddingHorizontal: 16,
    fontSize: 16,
    color: colors.text.primary,
    borderWidth: 1,
    borderColor: colors.border.light,
  },
  goButton: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
  goButtonDisabled: {
    opacity: 0.5,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    padding: 10,
    backgroundColor: `${colors.status.error}10`,
    borderRadius: 8,
  },
  errorText: {
    fontSize: 13,
    color: colors.status.error,
    flex: 1,
  },
  howItWorks: {
    marginBottom: 32,
  },
  howTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text.primary,
    marginBottom: 16,
  },
  howRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  howIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: `${colors.accent}10`,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  howText: {
    fontSize: 15,
    color: colors.text.primary,
    flex: 1,
    lineHeight: 21,
  },
  electricianLink: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  electricianLinkText: {
    fontSize: 14,
    color: colors.text.secondary,
  },
  electricianLinkBold: {
    color: colors.accent,
    fontWeight: '600',
  },
});
