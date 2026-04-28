import React, { useMemo } from 'react';
import { TouchableOpacity, StyleSheet, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useColors } from '../../hooks/useColors';
import { shadows } from '../../constants/shadows';
import { useAuth } from '../../contexts/AuthContext';

/**
 * Profile avatar button — 40×40 white circle. Shows the company logo
 * if one has been uploaded, otherwise falls back to a person-circle
 * outline icon. Tapping pushes the Settings stack.
 */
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
        <Ionicons name="person-circle-outline" size={24} color={colors.text.primary} />
      )}
    </TouchableOpacity>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  button: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.bg.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.light,
    overflow: 'hidden',
    ...shadows.button,
  },
  logo: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
});
