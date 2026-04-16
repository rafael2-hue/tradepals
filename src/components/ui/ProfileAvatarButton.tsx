import React from 'react';
import { TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { colors } from '../../constants/colors';
import { shadows } from '../../constants/shadows';

/**
 * Profile avatar button — 40×40 white circle with a person-circle outline
 * icon. Sits top-left on every tab-root header and pushes the Settings
 * stack when tapped. Visually matches the help button on NewQuoteScreen
 * so the two icons read as a balanced pair.
 */
export default function ProfileAvatarButton() {
  const navigation = useNavigation<any>();

  return (
    <TouchableOpacity
      onPress={() => navigation.navigate('Settings')}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel="Open settings"
      style={styles.button}
    >
      <Ionicons name="person-circle-outline" size={24} color={colors.text.primary} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.light,
    ...shadows.button,
  },
});
