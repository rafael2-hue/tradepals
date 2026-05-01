import React, { useMemo } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { MenuView } from '@react-native-menu/menu';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useColors } from '../hooks/useColors';
import { shadows } from '../constants/shadows';
import { spacing } from '../constants/spacing';

const FAB_SIZE = 48;

export default function FloatingActionButton({ state, descriptors, navigation }: BottomTabBarProps) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();

  // Mirror FloatingTabBar's visibility rules — hide on sub-screens of any
  // tab stack, and respect tabBarStyle.display === 'none' overrides.
  const focusedRoute = state.routes[state.index];
  const focusedDescriptor = descriptors[focusedRoute.key];
  const tabBarStyle = focusedDescriptor.options.tabBarStyle as { display?: string } | undefined;
  if (tabBarStyle?.display === 'none') return null;
  const nestedState = focusedRoute.state;
  if (nestedState && typeof nestedState.index === 'number' && nestedState.index > 0) return null;

  const nav = navigation as unknown as { navigate: (name: string, params?: unknown) => void };

  const handle = (event: string) => {
    if (event === 'newQuote') {
      nav.navigate('Quote', { screen: 'NewQuote' });
    } else if (event === 'newInvoice') {
      // Invoices live on a job — route to Jobs so the user picks one and
      // taps Send Invoice from JobDetail.
      nav.navigate('Jobs', { screen: 'JobsList' });
    } else if (event === 'eicr' || event === 'eic' || event === 'meiwc') {
      nav.navigate('Certs', { screen: 'EICRSectionHub', params: { certificateType: event } });
    }
  };

  // Sit above the floating tab pill (~80pt visual height + safe area).
  const bottom = (insets.bottom > 0 ? insets.bottom : spacing.sm) + 80;

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom }]}>
      <MenuView
        title="Create"
        onPressAction={({ nativeEvent }) => handle(nativeEvent.event)}
        shouldOpenOnLongPress={false}
        actions={[
          { id: 'newQuote', title: 'New Quote', image: 'cash' },
          {
            id: 'newCertificate',
            title: 'New Certificate',
            image: 'doc.text',
            subactions: [
              { id: 'eicr', title: 'EICR' },
              { id: 'eic', title: 'EIC' },
              { id: 'meiwc', title: 'MEIWC' },
            ],
          },
          { id: 'newInvoice', title: 'New Invoice', image: 'doc.plaintext' },
        ]}
      >
        <TouchableOpacity
          activeOpacity={0.7}
          style={styles.button}
          accessibilityRole="button"
          accessibilityLabel="Create"
        >
          <Ionicons name="add" size={24} color={colors.white} />
        </TouchableOpacity>
      </MenuView>
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) =>
  StyleSheet.create({
    wrap: {
      position: 'absolute',
      left: 0,
      right: 0,
      alignItems: 'center',
    },
    button: {
      width: FAB_SIZE,
      height: FAB_SIZE,
      borderRadius: FAB_SIZE / 2,
      backgroundColor: colors.text.primary,
      alignItems: 'center',
      justifyContent: 'center',
      ...shadows.button,
    },
  });
