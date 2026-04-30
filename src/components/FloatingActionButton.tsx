import React, { useEffect, useMemo, useRef } from 'react';
import {
  ActionSheetIOS,
  Alert,
  Animated,
  Platform,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useColors } from '../hooks/useColors';
import { shadows } from '../constants/shadows';
import { spacing } from '../constants/spacing';
import { tabBarVisibility } from '../lib/tabBarVisibility';

const FAB_SIZE = 56;
const HIDDEN_OFFSET = 140;

export default function FloatingActionButton({ state, descriptors, navigation }: BottomTabBarProps) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const translateY = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const unsub = tabBarVisibility.subscribe((hidden) => {
      Animated.timing(translateY, {
        toValue: hidden ? HIDDEN_OFFSET : 0,
        duration: 220,
        useNativeDriver: true,
      }).start();
    });
    return unsub;
  }, [translateY]);

  // Mirror FloatingTabBar's visibility rules — hide on sub-screens of any
  // tab stack, and respect tabBarStyle.display === 'none' overrides.
  const focusedRoute = state.routes[state.index];
  const focusedDescriptor = descriptors[focusedRoute.key];
  const tabBarStyle = focusedDescriptor.options.tabBarStyle as { display?: string } | undefined;
  if (tabBarStyle?.display === 'none') return null;
  const nestedState = focusedRoute.state;
  if (nestedState && typeof nestedState.index === 'number' && nestedState.index > 0) return null;

  const nav = navigation as unknown as { navigate: (name: string, params?: unknown) => void };

  const goNewQuote = () => {
    nav.navigate('Quote', { screen: 'NewQuote' });
  };

  const goNewCertificate = () => {
    Alert.alert('New Certificate', 'What type?', [
      {
        text: 'EICR',
        onPress: () =>
          nav.navigate('Certs', { screen: 'EICRSectionHub', params: { certificateType: 'eicr' } }),
      },
      {
        text: 'EIC',
        onPress: () =>
          nav.navigate('Certs', { screen: 'EICRSectionHub', params: { certificateType: 'eic' } }),
      },
      {
        text: 'MEIWC',
        onPress: () =>
          nav.navigate('Certs', { screen: 'EICRSectionHub', params: { certificateType: 'meiwc' } }),
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  // Invoices live on a job — route to Jobs so the user picks one and
  // taps Send Invoice from JobDetail.
  const goNewInvoice = () => {
    nav.navigate('Jobs', { screen: 'JobsList' });
  };

  const handlePress = () => {
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          title: 'Create',
          options: ['New Quote', 'New Certificate', 'New Invoice', 'Cancel'],
          cancelButtonIndex: 3,
        },
        (idx) => {
          if (idx === 0) goNewQuote();
          else if (idx === 1) goNewCertificate();
          else if (idx === 2) goNewInvoice();
        },
      );
    } else {
      Alert.alert('Create', undefined, [
        { text: 'New Quote', onPress: goNewQuote },
        { text: 'New Certificate', onPress: goNewCertificate },
        { text: 'New Invoice', onPress: goNewInvoice },
        { text: 'Cancel', style: 'cancel' },
      ]);
    }
  };

  // Sit above the floating tab pill (~80pt visual height + safe area).
  const bottom = (insets.bottom > 0 ? insets.bottom : spacing.sm) + 80;

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[styles.wrap, { bottom, transform: [{ translateY }] }]}
    >
      <TouchableOpacity
        activeOpacity={0.7}
        style={styles.button}
        onPress={handlePress}
        accessibilityRole="button"
        accessibilityLabel="Create"
      >
        <Ionicons name="add" size={28} color={colors.white} />
      </TouchableOpacity>
    </Animated.View>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) =>
  StyleSheet.create({
    wrap: {
      position: 'absolute',
      right: spacing.lg,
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
