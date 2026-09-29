import React, { useState, useMemo } from 'react';
import {
  View,
  TextInput as RNTextInput,
  Text,
  StyleSheet,
  ViewStyle,
  TextInputProps as RNTextInputProps,
} from 'react-native';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { radii } from '../../constants/radii';
import { spacing, layout } from '../../constants/spacing';

interface AppTextInputProps extends Omit<RNTextInputProps, 'style'> {
  label?: string;
  error?: string;
  containerStyle?: ViewStyle;
  inputStyle?: ViewStyle;
  dark?: boolean;
}

export default function AppTextInput({
  label,
  error,
  containerStyle,
  inputStyle,
  multiline,
  dark,
  ...props
}: AppTextInputProps) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [focused, setFocused] = useState(false);

  return (
    <View style={containerStyle}>
      {label && <Text style={[styles.label, dark && styles.labelDark]}>{label}</Text>}
      <RNTextInput
        style={[
          styles.input,
          dark && styles.inputDark,
          focused && (dark ? styles.inputFocusedDark : styles.inputFocused),
          error && styles.inputError,
          multiline && styles.multiline,
          inputStyle,
        ]}
        placeholderTextColor={dark ? 'rgba(255,255,255,0.3)' : colors.text.tertiary}
        onFocus={(e) => {
          setFocused(true);
          props.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          props.onBlur?.(e);
        }}
        multiline={multiline}
        {...props}
      />
      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  label: {
    ...typography.labelSm,
    color: colors.text.secondary,
    marginBottom: spacing.xs,
  },
  input: {
    height: layout.inputHeight,
    backgroundColor: colors.bg.input,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    ...typography.body,
    // SPT-286 — typography.body carries lineHeight:24 for static body
    // text, but on editable TextInput iOS re-measures the line box
    // every time a glyph is inserted, producing the per-keystroke
    // character wobble. Clearing lineHeight lets iOS use the font's
    // intrinsic line height and the cursor stays stable.
    lineHeight: undefined,
    color: colors.text.primary,
  },
  inputFocused: {
    backgroundColor: colors.border.light,
    borderBottomWidth: 2,
    borderBottomColor: colors.accent,
  },
  labelDark: {
    color: 'rgba(255,255,255,0.6)',
  },
  inputDark: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    color: colors.white,
  },
  inputFocusedDark: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderBottomWidth: 2,
    borderBottomColor: colors.accent,
  },
  inputError: {
    borderColor: colors.status.error,
  },
  multiline: {
    height: undefined,
    minHeight: 100,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    textAlignVertical: 'top',
  },
  error: {
    ...typography.caption,
    color: colors.status.error,
    marginTop: spacing.xs,
  },
});
