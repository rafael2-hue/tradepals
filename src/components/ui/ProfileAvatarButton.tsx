import React from 'react';
import { TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';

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
      <Ionicons name="person-circle-outline" size={24} color="#0E0E0C" />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#E8EAE9',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 3,
  },
});
