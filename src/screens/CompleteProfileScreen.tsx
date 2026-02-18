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
          <Text style={styles.logo}>QuotePilot</Text>
          <Text style={styles.title}>Set up your business</Text>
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
    backgroundColor: colors.bg.primary,
  },
  inner: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 36,
  },
  logo: {
    fontSize: 32,
    fontWeight: '800',
    color: colors.accent,
    marginBottom: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text.primary,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  form: {
    marginBottom: 32,
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text.primary,
    marginBottom: 6,
    marginTop: 16,
  },
  input: {
    backgroundColor: colors.bg.grouped,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 17,
    color: colors.text.primary,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.light,
  },
  button: {
    backgroundColor: colors.accent,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 24,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.white,
  },
  signOutButton: {
    alignItems: 'center',
  },
  signOutText: {
    fontSize: 15,
    color: colors.text.tertiary,
  },
});
