import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing, layout } from '../../constants/spacing';
import { radii } from '../../constants/radii';
import { useAuth } from '../../contexts/AuthContext';
import { AppTextInput, Button } from '../../components/ui';

export default function CompleteProfileScreen() {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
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
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />
      <SafeAreaView style={styles.safeAreaTop} edges={['top']} />
      <SafeAreaView style={styles.safeAreaBottom} edges={['bottom']}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
          >
            {/* Navy hero */}
            <View style={styles.hero}>
              <View style={styles.iconCircle}>
                <Ionicons name="briefcase" size={32} color={colors.primary} />
              </View>
              <Text style={styles.heroTitle}>Set up your business</Text>
              <Text style={styles.heroSubtitle}>
                Just a couple of details so your AI assistant knows who it's working for
              </Text>
            </View>

            {/* Form area */}
            <View style={styles.formArea}>
              <AppTextInput
                label="Business Name"
                placeholder="e.g. Smith Electrical Services"
                value={businessName}
                onChangeText={setBusinessName}
                autoCorrect={false}
                autoFocus
              />

              <AppTextInput
                label="Your Name"
                placeholder="e.g. John Smith"
                value={contactName}
                onChangeText={setContactName}
                autoCorrect={false}
                containerStyle={{ marginTop: spacing.lg }}
              />

              <Button
                variant="primary"
                title="Get Started"
                onPress={handleComplete}
                loading={loading}
                style={{ marginTop: spacing.xxl }}
              />

              <TouchableOpacity onPress={signOut} style={styles.signOutButton}>
                <Text style={styles.signOutText}>Sign out</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  root: {
    flex: 1,
  },
  safeAreaTop: {
    backgroundColor: colors.primary,
  },
  safeAreaBottom: {
    flex: 1,
    backgroundColor: colors.bg.screen,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    backgroundColor: colors.primary,
  },
  hero: {
    backgroundColor: colors.primary,
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.xxxl + spacing.xl,
    paddingBottom: spacing.xxxl,
    alignItems: 'center',
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  heroTitle: {
    ...typography.display,
    color: colors.white,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  heroSubtitle: {
    ...typography.body,
    color: 'rgba(255,255,255,0.7)',
    textAlign: 'center',
    lineHeight: 24,
    paddingHorizontal: spacing.lg,
  },
  formArea: {
    flex: 1,
    backgroundColor: colors.bg.screen,
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.xxxl,
    paddingBottom: spacing.xl,
  },
  signOutButton: {
    alignItems: 'center',
    marginTop: spacing.xxxl,
  },
  signOutText: {
    ...typography.bodySm,
    color: colors.text.tertiary,
    textDecorationLine: 'none',
  },
});
