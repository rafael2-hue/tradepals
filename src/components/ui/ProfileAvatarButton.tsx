import React, { useMemo } from 'react';
import { TouchableOpacity, StyleSheet, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useColors } from '../../hooks/useColors';
import { shadows } from '../../constants/shadows';
import { useAuth } from '../../contexts/AuthContext';

/**
 * Profile avatar button — circular tab-root entry point into Settings.
 * Shows the company logo if one has been uploaded, otherwise falls
 * back to a person-circle outline icon.
 *
 * SPT-206 — sized down from 40 → 32 so the tab-root header strip
 * (now a single inline row with title + actions) sits at iOS-nav-bar
 * height instead of the previous double-row stack.
 */
const AVATAR_SIZE = 32;

export default function ProfileAvatarButton() {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const navigation = useNavigation<any>();
  const { electrician } = useAuth();

  return (
    <TouchableOpacity
      onPress={() => navigation.navigate('Settings')}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel="Open settings"
      style={styles.button}
    >
      {electrician?.logo_url ? (
        <Image source={{ uri: electrician.logo_url }} style={styles.logo} />
      ) : (
        <Ionicons name="person-circle-outline" size={20} color={colors.text.primary} />
      )}
    </TouchableOpacity>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  button: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
    backgroundColor: colors.bg.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.light,
    overflow: 'hidden',
    ...shadows.button,
  },
  logo: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
  },
});
