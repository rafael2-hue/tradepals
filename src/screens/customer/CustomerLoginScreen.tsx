import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing, layout } from '../../constants/spacing';
import { radii } from '../../constants/radii';
import { shadows } from '../../constants/shadows';
import { useGuest } from '../../contexts/GuestContext';

export default function CustomerLoginScreen({ navigation }: { navigation: any }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [referralCode, setReferralCode] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const { loadElectricianBySlug } = useGuest();

  const handleGetQuote = async () => {
    const code = referralCode.trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
    if (!code) {
      Alert.alert('Enter a code', 'Ask your electrician for their TradePals referral code.');
      return;
    }
    setLookingUp(true);
    const found = await loadElectricianBySlug(code);
    setLookingUp(false);
    if (found) {
      navigation.navigate('CustomerQuoteChoice');
    } else {
      Alert.alert('Not Found', `No electrician found with code "${code}". Check the code and try again.`);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
      <ScrollView
        contentContainerStyle={{ flexGrow: 1 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
      >
      <View style={styles.content}>
        <Text style={styles.title}>Got a quote code?</Text>
        <Text style={styles.subtitle}>Enter the code your electrician gave you to get an instant quote.</Text>

        {/* Referral code input */}
        <View style={styles.codeCard}>
          <View style={styles.codeRow}>
            <TextInput
              style={styles.codeInput}
              placeholder="e.g. dave-sparks"
              placeholderTextColor={colors.text.tertiary}
              value={referralCode}
              onChangeText={setReferralCode}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="go"
              onSubmitEditing={handleGetQuote}
              autoFocus
            />
            <TouchableOpacity
              style={[styles.codeButton, (!referralCode.trim() || lookingUp) && styles.codeButtonDisabled]}
              onPress={handleGetQuote}
              disabled={!referralCode.trim() || lookingUp}
              activeOpacity={0.7}
            >
              {lookingUp ? (
                <ActivityIndicator size="small" color={colors.white} />
              ) : (
                <Ionicons name="chevron-forward" size={18} color={colors.white} />
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Back to main */}
        <TouchableOpacity
          style={styles.backLink}
          onPress={() => navigation.goBack()}
          activeOpacity={0.6}
        >
          <Ionicons name="chevron-back" size={16} color={colors.payment} />
          <Text style={styles.backLinkText}>Back</Text>
        </TouchableOpacity>
      </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg.screen,
  },
  content: {
    flex: 1,
    paddingHorizontal: layout.screenPadding,
    justifyContent: 'center',
  },
  title: {
    ...typography.h1,
    color: colors.text.primary,
    marginBottom: spacing.sm,
  },
  subtitle: {
    ...typography.body,
    color: colors.text.secondary,
    marginBottom: spacing.xxl,
    lineHeight: 22,
  },
  codeCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: spacing.lg,
    marginBottom: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border.light,
    ...shadows.sm,
  },
  codeRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  codeInput: {
    flex: 1,
    height: layout.inputHeight,
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    ...typography.body,
    color: colors.text.primary,
  },
  codeButton: {
    width: layout.inputHeight,
    height: layout.inputHeight,
    borderRadius: radii.md,
    backgroundColor: colors.payment,
    justifyContent: 'center',
    alignItems: 'center',
  },
  codeButtonDisabled: {
    opacity: 0.3,
  },
  backLink: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.lg,
  },
  backLinkText: {
    ...typography.label,
    color: colors.payment,
  },
});
