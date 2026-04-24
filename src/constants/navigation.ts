/**
 * No-op style retained as a callsite anchor. The native UITabBar from
 * @bottom-tabs/react-navigation (SPT-113) does not honour tabBarStyle, so
 * the four full-screen capture screens (LiveSession, EICRSession,
 * EICRCameraScan, EICRVoiceCapture) can no longer hide the tab bar
 * from JS. Tracked as a follow-up: present those screens as a fullscreen
 * modal at the root navigator level.
 */
export const TAB_BAR_DEFAULT_STYLE = {} as const;
