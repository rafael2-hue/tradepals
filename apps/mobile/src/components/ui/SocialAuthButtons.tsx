import React, { useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing, layout } from '../../constants/spacing';
import { radii } from '../../constants/radii';

interface SocialAuthButtonsProps {
  socialLoading: string | null;
  onApple: () => void;
  onGoogle: () => void;
  onEmail: () => void;
  emailLabel?: string;
}

export default function SocialAuthButtons({
  socialLoading,
  onApple,
  onGoogle,
  onEmail,
  emailLabel = 'Sign in with email',
}: SocialAuthButtonsProps) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <>
      <View style={styles.socialButtons}>
        {Platform.OS === 'ios' && (
          <TouchableOpacity
            style={[styles.socialButton, styles.appleButton]}
            onPress={onApple}
            disabled={socialLoading !== null}
           accessibilityRole="button">
            {socialLoading === 'apple' ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Ionicons name="logo-apple" size={20} color="#fff" />
                <Text style={[styles.socialButtonText, { color: '#fff' }]}>
                  Continue with Apple
                </Text>
              </>
            )}
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[styles.socialButton, styles.outlineButton]}
          onPress={onGoogle}
          disabled={socialLoading !== null}
         accessibilityRole="button">
          {socialLoading === 'google' ? (
            <ActivityIndicator color={colors.text.primary} />
          ) : (
            <>
              <Ionicons name="logo-google" size={18} color="#4285F4" />
              <Text style={styles.socialButtonText}>Continue with Google</Text>
            </>
          )}
        </TouchableOpacity>

      </View>

      {/* Divider */}
      <View style={styles.divider}>
        <View style={styles.dividerLine} />
        <Text style={styles.dividerText}>or</Text>
        <View style={styles.dividerLine} />
      </View>

      {/* Email option */}
      <TouchableOpacity
        style={[styles.socialButton, styles.outlineButton]}
        onPress={onEmail}
       accessibilityRole="button">
        <Ionicons name="mail-outline" size={18} color={colors.text.secondary} />
        <Text style={styles.socialButtonText}>{emailLabel}</Text>
      </TouchableOpacity>
    </>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  socialButtons: {
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  socialButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: layout.buttonHeight,
    borderRadius: radii.md,
    gap: spacing.md,
  },
  appleButton: {
    backgroundColor: '#000',
  },
  outlineButton: {
    borderWidth: 1,
    borderColor: colors.border.default,
  },
  socialButtonText: {
    ...typography.button,
    color: colors.text.primary,
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  dividerLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border.default,
  },
  dividerText: {
    ...typography.caption,
    color: colors.text.tertiary,
    paddingHorizontal: spacing.lg,
  },
});
