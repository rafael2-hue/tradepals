import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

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

export type KeyboardEventMeta = {
  duration: number;
  // iOS easing strings reported by RN: 'easeIn' | 'easeOut' | 'easeInEaseOut' | 'keyboard' | 'linear'
  easing: string;
};

/**
 * Returns the current software keyboard state — visibility + height.
 * Screens with absolute-positioned floating bars (`position:'absolute',
 * bottom:0`) use `height` to offset themselves above the keyboard since
 * those bars don't get picked up by a KeyboardAvoidingView wrapper.
 *
 * Also returns `meta` (duration + easing from the keyboard event) so
 * callers that need a smooth slide can drive an Animated.timing in sync
 * with the keyboard's native animation. Don't use LayoutAnimation here —
 * LayoutAnimation.configureNext is a process-wide setting and colliding
 * with a React Navigation transition blows up RCTUIManager.createView.
 */
export function useKeyboard(): {
  visible: boolean;
  height: number;
  meta: KeyboardEventMeta;
} {
  const [visible, setVisible] = useState(false);
  const [height, setHeight] = useState(0);
  const [meta, setMeta] = useState<KeyboardEventMeta>({ duration: 250, easing: 'keyboard' });

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const show = Keyboard.addListener(showEvent, (e: any) => {
      setMeta({
        duration: e?.duration && e.duration > 0 ? e.duration : 250,
        easing: e?.easing ?? 'keyboard',
      });
      setVisible(true);
      setHeight(e.endCoordinates?.height ?? 0);
    });
    const hide = Keyboard.addListener(hideEvent, (e: any) => {
      setMeta({
        duration: e?.duration && e.duration > 0 ? e.duration : 250,
        easing: e?.easing ?? 'keyboard',
      });
      setVisible(false);
      setHeight(0);
    });

    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return { visible, height, meta };
}
