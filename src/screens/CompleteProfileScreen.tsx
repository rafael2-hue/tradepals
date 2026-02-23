import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../constants/colors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { useAuth } from '../contexts/AuthContext';

export default function CompleteProfileScreen() {
  const { completeProfile, signOut, user } = useAuth();
  const [businessName, setBusinessName] = useState('');
  const [contactName, setContactName] = useState(
    user?.user_metadata?.full_name || user?.user_metadata?.name || ''
  );
  const [loading, setLoading] = useState(false);

  const handleComplete = async () => {
    if (!businessName.trim() || !contactName.trim()) {
      Alert.alert('Missing fields', 'Please fill in both fields to continue.');
      return;
    }

    setLoading(true);
    const { error } = await completeProfile(businessName.trim(), contactName.trim());
    setLoading(false);

    if (error) {
      Alert.alert('Setup failed', error);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.inner}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <Text style={styles.overline}>SETUP</Text>
          <Text style={styles.title}>Set up your{'\n'}business</Text>
          <Text style={styles.subtitle}>
            Just a couple of details so your AI assistant knows who it's working for.
          </Text>
        </View>

        <View style={styles.form}>
          <Text style={styles.label}>Business Name</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. Smith Electrical Services"
            placeholderTextColor={colors.text.tertiary}
            value={businessName}
            onChangeText={setBusinessName}
            autoCorrect={false}
            autoFocus
          />

          <Text style={styles.label}>Your Name</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. John Smith"
            placeholderTextColor={colors.text.tertiary}
            value={contactName}
            onChangeText={setContactName}
            autoCorrect={false}
          />

          <TouchableOpacity
            style={[styles.button, loading && styles.buttonDisabled]}
            onPress={handleComplete}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Text style={styles.buttonText}>Get Started</Text>
            )}
          </TouchableOpacity>
        </View>

        <TouchableOpacity onPress={signOut} style={styles.signOutButton}>
          <Text style={styles.signOutText}>Sign out</Text>
        </TouchableOpacity>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg.screen,
  },
  inner: {
    flex: 1,
    paddingHorizontal: layout.screenPadding,
    justifyContent: 'center',
  },
  header: {
    marginBottom: spacing.xxxl,
  },
  overline: {
    ...typography.overline,
    color: colors.text.tertiary,
    marginBottom: spacing.md,
  },
  title: {
    ...typography.display,
    color: colors.text.primary,
    marginBottom: spacing.md,
  },
  subtitle: {
    ...typography.body,
    color: colors.text.secondary,
    lineHeight: 24,
  },
  form: {
    marginBottom: spacing.xxxl,
  },
  label: {
    ...typography.labelSm,
    color: colors.text.secondary,
    marginBottom: spacing.sm,
    marginTop: spacing.xl,
  },
  input: {
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    height: layout.inputHeight,
    ...typography.body,
    color: colors.text.primary,
  },
  button: {
    backgroundColor: colors.primary,
    height: layout.buttonHeight,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.xxl,
  },
  buttonDisabled: {
    opacity: 0.3,
  },
  buttonText: {
    ...typography.button,
    color: colors.white,
  },
  signOutButton: {
    alignItems: 'center',
  },
  signOutText: {
    ...typography.bodySm,
    color: colors.text.tertiary,
    textDecorationLine: 'underline',
  },
});
