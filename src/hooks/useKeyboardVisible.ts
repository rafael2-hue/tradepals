import { useEffect, useState } from 'react';
import { Keyboard, LayoutAnimation, Platform, UIManager } from 'react-native';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

/**
 * SPT-56 — returns `true` while the software keyboard is up.
 *
 * Used by any screen with a fixed bottom action bar that carries
 * home-indicator padding. When the keyboard is visible the 34px
 * bottom-inset should collapse so the bar sits flush against the
 * top of the keyboard instead of floating above it.
 *
 * Uses `keyboardWillShow/keyboardWillHide` on iOS for animation
 * sync, falls back to `keyboardDidShow/Hide` on Android.
 */
export function useKeyboardVisible(): boolean {
  const { visible } = useKeyboard();
  return visible;
}

/**
 * Returns the current software keyboard state — visibility + height.
 * Screens with absolute-positioned floating bars (`position:'absolute',
 * bottom:0`) use `height` to offset themselves above the keyboard since
 * those bars don't get picked up by a KeyboardAvoidingView wrapper.
 */
export function useKeyboard(): { visible: boolean; height: number } {
  const [visible, setVisible] = useState(false);
  const [height, setHeight] = useState(0);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const show = Keyboard.addListener(showEvent, (e) => {
      configureAnimationFromEvent(e);
      setVisible(true);
      setHeight(e.endCoordinates?.height ?? 0);
    });
    const hide = Keyboard.addListener(hideEvent, (e) => {
      configureAnimationFromEvent(e);
      setVisible(false);
      setHeight(0);
    });

    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return { visible, height };
}

// Match the keyboard's native animation curve + duration so `bottom` / inset
// state changes driven by this hook slide in sync with the keyboard instead
// of snapping. Falls back to a sensible default if the event doesn't supply
// timing metadata (keyboardDidShow on older Android, tests, etc).
function configureAnimationFromEvent(e: { duration?: number; easing?: string }) {
  const duration = e?.duration && e.duration > 0 ? e.duration : 250;
  const easingMap: Record<string, keyof typeof LayoutAnimation.Types> = {
    easeIn: 'easeIn',
    easeOut: 'easeOut',
    easeInEaseOut: 'easeInEaseOut',
    linear: 'linear',
    keyboard: 'keyboard',
  };
  const type =
    (e?.easing && LayoutAnimation.Types[easingMap[e.easing] ?? 'keyboard']) ||
    LayoutAnimation.Types.keyboard;
  LayoutAnimation.configureNext({
    duration,
    update: { type, property: LayoutAnimation.Properties.opacity },
  });
}
