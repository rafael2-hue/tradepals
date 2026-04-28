/**
 * SPT-145 — hook that returns the colour palette matching the current
 * system colour scheme (light or dark).
 *
 * Usage in a screen component:
 *
 *   const colors = useColors();
 *   <View style={{ backgroundColor: colors.bg.screen }} />
 *
 * To migrate an existing screen from `import { colors } from '../constants/colors'`:
 *   1. Replace the import with `import { useColors } from '../hooks/useColors'`.
 *   2. Inside the component body, add `const colors = useColors()`.
 *   3. Inline-style any place that previously read off the static StyleSheet
 *      so the dynamic tokens are evaluated per render. Anything that stays
 *      in StyleSheet.create() will freeze whichever palette was active when
 *      the module first loaded.
 *
 * Until a screen has been migrated, it reads from the default light
 * palette (the static `colors` export from constants/colors.ts).
 */

import { useColorScheme } from 'react-native';
import { colors as light, colorsDark as dark } from '../constants/colors';
import { useTheme } from '../contexts/ThemeContext';

export function useColors(): typeof light {
  // SPT-150 — in-app override beats system. Falls back to system when
  // the preference is 'system'. Defaults to light until the context is
  // mounted (App.tsx wraps the tree in ThemeProvider so this only
  // matters during the very first render).
  const { effective } = useTheme();
  return effective === 'dark' ? dark : light;
}

/** Synchronous one-shot reader — for files outside React (utils, libs). */
export function getColors(scheme: 'light' | 'dark' | null | undefined) {
  return scheme === 'dark' ? dark : light;
}
