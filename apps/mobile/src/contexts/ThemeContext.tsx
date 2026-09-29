/**
 * SPT-150 — in-app theme picker.
 *
 * Holds the user's stored preference (light / dark / system) and computes
 * the *effective* theme by combining it with the device colour scheme.
 * `useColors()` reads from this context so a manual override flips every
 * screen instantly without restarting the app.
 *
 * Default preference is `system` — first-launch users behave exactly like
 * before SPT-150 (follow iPhone Settings → Display). Once the user picks
 * Light or Dark, that override persists across launches via AsyncStorage.
 */

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Appearance, ColorSchemeName } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type ThemePreference = 'light' | 'dark' | 'system';
export type EffectiveTheme = 'light' | 'dark';

const STORAGE_KEY = 'theme_preference';

type ThemeContextValue = {
  preference: ThemePreference;
  setPreference: (p: ThemePreference) => void;
  effective: EffectiveTheme;
};

const ThemeContext = createContext<ThemeContextValue>({
  preference: 'system',
  setPreference: () => {},
  effective: 'light',
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // SPT-198 — react-native's `useColorScheme()` is throttled (16ms
  // window) and on some iOS builds drops the change event entirely
  // when the user toggles Settings → Display & Brightness with the
  // app foregrounded. The bare `Appearance` API is the source of
  // truth and exposes a real listener that fires every time the
  // OS scheme changes. Using it directly here means a Settings →
  // Theme = System pick now visibly tracks every system flip.
  const [systemScheme, setSystemScheme] = useState<ColorSchemeName>(
    Appearance.getColorScheme(),
  );
  const [preference, setPreferenceState] = useState<ThemePreference>('system');

  useEffect(() => {
    const sub = Appearance.addChangeListener(({ colorScheme }) => {
      setSystemScheme(colorScheme);
    });
    return () => sub.remove();
  }, []);

  // Load stored preference on mount.
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((v) => {
        if (v === 'light' || v === 'dark' || v === 'system') {
          setPreferenceState(v);
        }
      })
      .catch(() => {});
  }, []);

  const setPreference = useCallback((p: ThemePreference) => {
    setPreferenceState(p);
    AsyncStorage.setItem(STORAGE_KEY, p).catch(() => {});
  }, []);

  const effective: EffectiveTheme =
    preference === 'system'
      ? systemScheme === 'dark'
        ? 'dark'
        : 'light'
      : preference;

  return (
    <ThemeContext.Provider value={{ preference, setPreference, effective }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
