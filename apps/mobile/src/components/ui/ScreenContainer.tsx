import React, { useMemo } from 'react';
import { View, ScrollView, StyleSheet, ViewStyle, KeyboardAvoidingView, Platform, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useColors } from '../../hooks/useColors';
import { layout } from '../../constants/spacing';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

interface ScreenContainerProps {
  children: React.ReactNode;
  scroll?: boolean;
  padded?: boolean;
  edges?: ('top' | 'bottom' | 'left' | 'right')[];
  style?: ViewStyle;
  contentContainerStyle?: ViewStyle;
  keyboardAvoiding?: boolean;
  heroColor?: string;
  scrollViewStyle?: ViewStyle;
}

export default function ScreenContainer({
  children,
  scroll = true,
  padded = true,
  edges = ['top', 'left', 'right'],
  style,
  contentContainerStyle,
  keyboardAvoiding = false,
  heroColor,
  scrollViewStyle,
}: ScreenContainerProps) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const content = scroll ? (
    <ScrollView
      style={[styles.flex, scrollViewStyle]}
      contentContainerStyle={[
        padded && styles.padded,
        heroColor && styles.heroContentContainer,
        contentContainerStyle,
      ]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets={keyboardAvoiding}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.flex, padded && styles.padded, contentContainerStyle]}>
      {children}
    </View>
  );

  // Only use KeyboardAvoidingView for non-scroll mode;
  // scroll mode uses automaticallyAdjustKeyboardInsets instead
  const wrapped = keyboardAvoiding && !scroll ? (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {content}
    </KeyboardAvoidingView>
  ) : (
    content
  );

  return (
    <SafeAreaView edges={edges} style={[styles.container, heroColor && { backgroundColor: heroColor }, style]}>
      {heroColor && (
        <View style={[styles.heroBg, { backgroundColor: heroColor }]} pointerEvents="none" />
      )}
      {wrapped}
    </SafeAreaView>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg.screen,
  },
  flex: {
    flex: 1,
  },
  padded: {
    paddingHorizontal: layout.screenPadding,
  },
  heroBg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: SCREEN_HEIGHT * 0.35,
  },
  heroContentContainer: {
    paddingTop: 0,
  },
});
