import React, { useEffect, useRef, useState, useCallback } from 'react';

// SPT-270 — silence diagnostic console output in production builds.
//
// The codebase has 200+ console.log/warn calls used as dev tracing
// (module-ready signals, state-change traces, fetch logging, etc.).
// In production those are dead weight that clutters device logs and
// could expose payload shapes to anyone running `idevice_syslog`.
//
// Strategy: global override at app entry. __DEV__ is true for
// metro/Expo Go/expo run:ios; false for TestFlight + App Store
// archives. So dev still gets full noise; production gets a clean
// console.
//
// console.error is intentionally left alone — kept so any future
// production error sink (Sentry / device logs / TestFlight crash
// reporter) still sees real failures. The SPT-271 audit confirmed
// no sensitive payloads land in console.error today.
if (!__DEV__) {
  // eslint-disable-next-line no-console
  console.log = () => {};
  // eslint-disable-next-line no-console
  console.warn = () => {};
}

import AsyncStorage from '@react-native-async-storage/async-storage';
import { NavigationContainer, useNavigationContainerRef, getFocusedRouteNameFromRoute } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
// Try to import expo-linking (may fail if Expo Go version doesn't match SDK)
let Linking: any = { createURL: (path: string) => path, addEventListener: () => ({ remove: () => {} }), getInitialURL: async () => null };
try {
  Linking = require('expo-linking');
} catch {
  console.log('[App] expo-linking native module not available');
}
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { supabase } from './src/lib/supabase';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
// SPT-299 — Inter font dropped in favour of SF Pro (system default on iOS).
// No font preload needed; React Native uses fontWeight on the system font.
let Notifications: any = null;
try {
  Notifications = require('expo-notifications');
} catch {
  console.log('[App] expo-notifications not available');
}

// Try to import Stripe (unavailable in Expo Go)
let StripeProvider: any = null;
try {
  StripeProvider = require('@stripe/stripe-react-native').StripeProvider;
} catch {
  console.log('[App] @stripe/stripe-react-native not available (Expo Go mode)');
}
import { AuthProvider, useAuth } from './src/contexts/AuthContext';
import { ThemeProvider, useTheme } from './src/contexts/ThemeContext';

// SPT-149/150 — StatusBar style needs to follow our in-app override
// (Light / Dark / System), not just system colour scheme. style="auto"
// reads system, so when user picks Dark while iPhone is in Light, the
// status bar would render dark glyphs on our dark app → invisible.
function ThemedStatusBar() {
  const { effective } = useTheme();
  return <StatusBar style={effective === 'dark' ? 'light' : 'dark'} />;
}
import { registerPushToken, setupNotificationListeners } from './src/lib/notifications';
import { GuestProvider, useGuest } from './src/contexts/GuestContext';
import CustomerLoginScreen from './src/screens/customer/CustomerLoginScreen';
import CustomerHomeScreen from './src/screens/customer/CustomerHomeScreen';
import CustomerJobDetailScreen from './src/screens/customer/CustomerJobDetailScreen';
import CustomerEmailLoginScreen from './src/screens/customer/CustomerEmailLoginScreen';
import LoginScreen from './src/screens/auth/LoginScreen';
import SignUpScreen from './src/screens/auth/SignUpScreen';
import ForgotPasswordScreen from './src/screens/auth/ForgotPasswordScreen';
import CustomerWelcomeScreen from './src/screens/customer/CustomerWelcomeScreen';
import CustomerQuoteChoiceScreen from './src/screens/customer/CustomerQuoteChoiceScreen';
import NewQuoteScreen from './src/screens/NewQuoteScreen';
import HomeScreen from './src/screens/HomeScreen';
import LiveSessionScreen from './src/screens/LiveSessionScreen';
import ManualQuoteScreen from './src/screens/ManualQuoteScreen';
import ManualAuthoringScreen from './src/screens/ManualAuthoringScreen';
import EditCustomerScreen from './src/screens/EditCustomerScreen';
import QuoteReviewScreen from './src/screens/QuoteReviewScreen';
import SupportScreen from './src/screens/SupportScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import ReferralEarningsScreen from './src/screens/ReferralEarningsScreen';
import JobsListScreen from './src/screens/JobsListScreen';
import JobDetailScreen from './src/screens/JobDetailScreen';
import ReferJobScreen from './src/screens/ReferJobScreen';
import TrainAIScreen from './src/screens/TrainAIScreen';
import EditDetailsScreen from './src/screens/EditDetailsScreen';
import InvoiceBrandingScreen from './src/screens/InvoiceBrandingScreen';
import BankDetailsScreen from './src/screens/BankDetailsScreen';
import IntegrationsScreen from './src/screens/IntegrationsScreen';
import PayoutsScreen from './src/screens/PayoutsScreen';
import OnboardingFlow from './src/screens/onboarding/OnboardingFlow';
import FeedbackScreen from './src/screens/FeedbackScreen';
import CompleteProfileScreen from './src/screens/auth/CompleteProfileScreen';
import OnboardingScreen from './src/screens/auth/OnboardingScreen';
import WalkthroughScreen from './src/screens/WalkthroughScreen';
import EICRListScreen from './src/screens/eicr/EICRListScreen';
import EICRSectionHubScreen from './src/screens/eicr/EICRSectionHubScreen';
import ScanCertScreen from './src/screens/eicr/ScanCertScreen';
import CertEditorScreen from './src/screens/eicr/CertEditorScreen';
import CertCropScreen from './src/screens/eicr/CertCropScreen';
import CertCameraScreen from './src/screens/eicr/CertCameraScreen';
import LinkJobPickerScreen from './src/screens/eicr/LinkJobPickerScreen';
import EICRSessionScreen from './src/screens/eicr/EICRSessionScreen';
import EICRReviewScreen from './src/screens/eicr/EICRReviewScreen';
import EICRCameraScanScreen from './src/screens/eicr/EICRCameraScanScreen';
import EICRFieldFillScreen from './src/screens/eicr/EICRFieldFillScreen';
import EICRVoiceCaptureScreen from './src/screens/eicr/EICRVoiceCaptureScreen';
import CustomerVoiceQuoteScreen from './src/screens/customer/CustomerVoiceQuoteScreen';
import OfficialQuoteScreen from './src/screens/OfficialQuoteScreen';
import SignatureCaptureScreen from './src/screens/SignatureCaptureScreen';
import CustomerInvoiceScreen from './src/screens/customer/CustomerInvoiceScreen';
import CustomerInboxScreen from './src/screens/customer/CustomerInboxScreen';
import SubscriptionScreen from './src/screens/SubscriptionScreen';
import { colors } from './src/constants/colors';
import { extractSlugFromUrl, extractInviteTokenFromUrl } from './src/lib/deep-link';
import ErrorBoundary from './src/components/ErrorBoundary';
import FloatingTabBar from './src/components/FloatingTabBar';

import { PostHogProvider as PHProvider, usePostHog } from 'posthog-react-native';

const POSTHOG_API_KEY = process.env.EXPO_PUBLIC_POSTHOG_API_KEY || '';
const POSTHOG_HOST = process.env.EXPO_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com';

SplashScreen.preventAutoHideAsync();

// Tracks screen views in PostHog using navigationRef — avoids useNavigationState issues
function PostHogScreenTracker({ navigationRef }: { navigationRef: any }) {
  const posthog = usePostHog();
  const currentRouteName = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (!navigationRef?.current || !posthog) return;

    const unsubscribe = navigationRef.current.addListener('state', () => {
      const route = navigationRef.current?.getCurrentRoute();
      if (route?.name && route.name !== currentRouteName.current) {
        currentRouteName.current = route.name;
        posthog.screen(route.name);
      }
    });

    return unsubscribe;
  }, [navigationRef, posthog]);

  return null;
}

Notifications?.setNotificationHandler?.({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

const Tab = createBottomTabNavigator();
const RootStack = createNativeStackNavigator();
const ElectricianRoot = createNativeStackNavigator();
const QuoteStack = createNativeStackNavigator();
const JobsStack = createNativeStackNavigator();
const EICRStack = createNativeStackNavigator();
const SupportStack = createNativeStackNavigator();
const ReferralsStack = createNativeStackNavigator();
const SettingsStack = createNativeStackNavigator();
// ═══════ Electrician Flow (authenticated) ═══════

function QuoteStackNavigator() {
  return (
    <QuoteStack.Navigator screenOptions={{ headerShown: false }}>
      {/* SPT-166 — Home is the new tab root. NewQuote stays in the
          stack so any deep links / customer guest flows that referenced
          it still work; just no longer the landing page. */}
      <QuoteStack.Screen name="Home" component={HomeScreen} />
      <QuoteStack.Screen name="NewQuote" component={NewQuoteScreen} />
      <QuoteStack.Screen
        name="LiveSession"
        component={LiveSessionScreen}
        options={{ gestureEnabled: false }}
      />
      <QuoteStack.Screen
        name="VoiceQuote"
        component={CustomerVoiceQuoteScreen}
        options={{ gestureEnabled: false }}
      />
      <QuoteStack.Screen name="ManualQuote" component={ManualQuoteScreen} />
      <QuoteStack.Screen name="ManualAuthoring" component={ManualAuthoringScreen} />
      <QuoteStack.Screen name="QuoteReview" component={QuoteReviewScreen} />
    </QuoteStack.Navigator>
  );
}

function JobsStackNavigator() {
  return (
    <JobsStack.Navigator screenOptions={{ headerShown: false }}>
      <JobsStack.Screen name="JobsList" component={JobsListScreen} />
      <JobsStack.Screen name="JobDetail" component={JobDetailScreen} />
      <JobsStack.Screen
        name="OfficialQuote"
        component={OfficialQuoteScreen}
        options={{
          // SPT-206 — invoice builder / Edit Invoice now opens as a
          // pageSheet (slides up, drag-to-dismiss). Same recipe as
          // EditCustomer / ReferJob / LinkJobPicker.
          presentation: 'pageSheet',
          gestureEnabled: true,
          sheetExpandsWhenScrolledToEdge: false,
          sheetCornerRadius: 24,
        }}
      />
      <JobsStack.Screen
        name="ReferJob"
        component={ReferJobScreen}
        options={{
          // SPT-206 — pageSheet. Same recipe as EditCustomer / LinkJobPicker.
          presentation: 'pageSheet',
          gestureEnabled: true,
          sheetExpandsWhenScrolledToEdge: false,
          sheetCornerRadius: 24,
        }}
      />
      <JobsStack.Screen
        name="EditCustomer"
        component={EditCustomerScreen}
        options={{
          // SPT-206 — present as a real iOS pageSheet (edge-to-edge,
          // drag-to-dismiss). Matches LinkJobPicker.
          presentation: 'pageSheet',
          gestureEnabled: true,
          sheetExpandsWhenScrolledToEdge: false,
          sheetCornerRadius: 24,
        }}
      />
      {/* SPT-117 — pre-send signature pad */}
      {/* SPT-292 — fullScreenModal lifts the canvas out of any
          underlying pageSheet so drawing strokes don't fight the
          sheet's swipe-down-to-dismiss gesture. */}
      <JobsStack.Screen
        name="SignatureCapture"
        component={SignatureCaptureScreen}
        options={{ presentation: 'fullScreenModal', gestureEnabled: false }}
      />
    </JobsStack.Navigator>
  );
}

function EICRStackNavigator() {
  return (
    <EICRStack.Navigator screenOptions={{ headerShown: false }}>
      <EICRStack.Screen name="EICRList" component={EICRListScreen} />
      <EICRStack.Screen name="EICRSectionHub" component={EICRSectionHubScreen} />
      {/* SPT-236 — when the FAB routes "+ New Certificate" via this
          name, the cert creation screen slides up as a pageSheet
          (matching the New Invoice flow). Editing an existing cert
          still goes through `EICRSectionHub` above with the default
          slide-from-right presentation, so the two flows feel
          appropriately different. Same component, two registrations. */}
      <EICRStack.Screen
        name="NewCertificate"
        component={EICRSectionHubScreen}
        options={{
          presentation: 'pageSheet',
          gestureEnabled: true,
          sheetExpandsWhenScrolledToEdge: false,
          sheetCornerRadius: 24,
        }}
      />
      {/* SPT-323 — scan-cert pivot. Same pageSheet recipe as
          NewCertificate so the two cert-creation flows feel uniform. */}
      <EICRStack.Screen
        name="ScanCert"
        component={ScanCertScreen}
        options={{
          presentation: 'pageSheet',
          gestureEnabled: true,
          sheetExpandsWhenScrolledToEdge: false,
          sheetCornerRadius: 24,
        }}
      />
      {/* SPT-341 — unified cert editor as a pushed full-screen route
          (was pageSheet). The sheet's drag-down gesture was stealing
          touches from in-canvas drags (field resize, etc.), making the
          editor unusable on a phone. */}
      <EICRStack.Screen
        name="CertEditor"
        component={CertEditorScreen}
        options={{
          gestureEnabled: true,
        }}
      />
      <EICRStack.Screen
        name="CertCrop"
        component={CertCropScreen}
        options={{
          gestureEnabled: true,
        }}
      />
      <EICRStack.Screen
        name="CertCamera"
        component={CertCameraScreen}
        options={{
          gestureEnabled: false,
          headerShown: false,
        }}
      />
      {/* SPT-206 — Link-to-Job picker presented as a real iOS sheet
          (UISheetPresentationController under the hood). */}
      <EICRStack.Screen
        name="LinkJobPicker"
        component={LinkJobPickerScreen}
        options={{
          // SPT-206 — `pageSheet` is the only presentation that's
          // edge-to-edge on iPhone iOS 18. `formSheet` on iOS 18
          // forces card margins regardless of detents, which is the
          // "sides showing" the user kept seeing. pageSheet height
          // is system-controlled (~90%); accept that as the trade.
          presentation: 'pageSheet',
          gestureEnabled: true,
          sheetExpandsWhenScrolledToEdge: false,
          sheetCornerRadius: 24,
        }}
      />
      <EICRStack.Screen
        name="EICRSession"
        component={EICRSessionScreen}
        options={{ gestureEnabled: false }}
      />
      <EICRStack.Screen name="EICRReview" component={EICRReviewScreen} />
      <EICRStack.Screen
        name="EICRVoiceCapture"
        component={EICRVoiceCaptureScreen}
        options={{ gestureEnabled: false }}
      />
      <EICRStack.Screen
        name="EICRFieldFill"
        component={EICRFieldFillScreen}
        options={{ gestureEnabled: false }}
      />
      <EICRStack.Screen
        name="EICRCameraScan"
        component={EICRCameraScanScreen}
        options={{ gestureEnabled: false }}
      />
      {/* SPT-292 — signature capture is now also reachable from the
          cert flow (was JobsStack-only for the invoice signature
          path). Same component, separate registration so each stack
          owns its own back-stack semantics. fullScreenModal +
          gestureEnabled:false so the canvas isn't trapped inside the
          NewCertificate pageSheet's swipe-down-to-dismiss gesture. */}
      <EICRStack.Screen
        name="SignatureCapture"
        component={SignatureCaptureScreen}
        options={{ presentation: 'fullScreenModal', gestureEnabled: false }}
      />
    </EICRStack.Navigator>
  );
}

function SupportStackNavigator() {
  return (
    <SupportStack.Navigator screenOptions={{ headerShown: false }}>
      <SupportStack.Screen name="SupportHome" component={SupportScreen} />
    </SupportStack.Navigator>
  );
}

// SPT-70 — Referrals promoted from Settings sub-screen to a primary tab.
function ReferralsStackNavigator() {
  return (
    <ReferralsStack.Navigator screenOptions={{ headerShown: false }}>
      <ReferralsStack.Screen name="ReferralsHome" component={ReferralEarningsScreen} />
    </ReferralsStack.Navigator>
  );
}

function SettingsStackNavigator() {
  return (
    <SettingsStack.Navigator screenOptions={{ headerShown: false }}>
      <SettingsStack.Screen name="SettingsHome" component={SettingsScreen} />
      <SettingsStack.Screen name="TrainAI" component={TrainAIScreen} />
      <SettingsStack.Screen name="QuoteReview" component={QuoteReviewScreen} />
      {/* SPT-253 — Subscription presents as a pageSheet slide-up
          (matches the Integrations / Invoice / Cert sheet pattern).
          PaywallScreen's existing `ScreenHeader title="Choose Your Plan"
          onBack={onDismiss}` doubles as the sheet header / close. */}
      <SettingsStack.Screen
        name="Subscription"
        component={SubscriptionScreen}
        options={{
          presentation: 'pageSheet',
          gestureEnabled: true,
          sheetExpandsWhenScrolledToEdge: false,
          sheetCornerRadius: 24,
        }}
      />
      <SettingsStack.Screen name="EditDetails" component={EditDetailsScreen} />
      <SettingsStack.Screen
        name="InvoiceBranding"
        component={InvoiceBrandingScreen}
        options={{
          presentation: 'pageSheet',
          gestureEnabled: true,
          sheetExpandsWhenScrolledToEdge: false,
          sheetCornerRadius: 24,
        }}
      />
      <SettingsStack.Screen name="BankDetails" component={BankDetailsScreen} />
      <SettingsStack.Screen name="Payouts" component={PayoutsScreen} />
      {/* SPT-242 - Integrations as a slide-up sheet (matches Invoice /
          Cert sheet pattern). Three stacked detail cards inside. */}
      <SettingsStack.Screen
        name="Integrations"
        component={IntegrationsScreen}
        options={{
          presentation: 'pageSheet',
          gestureEnabled: true,
          sheetExpandsWhenScrolledToEdge: false,
          sheetCornerRadius: 24,
        }}
      />
      {/* SPT-70 — Support moved into Settings now that Referrals owns its
          tab slot. Keep ReferralEarnings registered here so legacy
          navigation.navigate('ReferralEarnings') deep links still work. */}
      <SettingsStack.Screen name="Support" component={SupportScreen} />
      <SettingsStack.Screen name="ReferralEarnings" component={ReferralEarningsScreen} />
    </SettingsStack.Navigator>
  );
}

// SPT-218 — `hideTabOnSubScreens` removed. FloatingTabBar now reads
// the navigation state directly and animates itself out whenever the
// focused descendant stack is past index 0. Single source of truth,
// no per-tab option needed.

function ElectricianTabs() {
  const { user } = useAuth();

  useEffect(() => {
    if (user?.id) {
      registerPushToken(user.id);
    }
  }, [user?.id]);

  useEffect(() => {
    const cleanup = setupNotificationListeners();
    return cleanup;
  }, []);

  return (
    <Tab.Navigator
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        // SPT-90 — kill the default tab bar container background; our
        // FloatingTabBar renders its own white pill with shadow.
        tabBarStyle: { backgroundColor: 'transparent', borderTopWidth: 0, elevation: 0 },
      }}
    >
      <Tab.Screen name="Home" component={QuoteStackNavigator} />
      {/* SPT-222 — Jobs swapped left of Certs so the more frequently-
          used tab sits closer to the thumb-friendly inner position. */}
      <Tab.Screen name="Jobs" component={JobsStackNavigator} />
      <Tab.Screen name="Certs" component={EICRStackNavigator} />
      {/* SPT-70 — Referrals replaces Support in the primary nav.
          Support now lives in Settings.
          SPT-202 — surfaced as "Network" so the label encourages
          electricians to pass leads to other traders, not just to
          read about commissions. The route name stays a private
          implementation detail; only the visible label changed. */}
      <Tab.Screen name="Network" component={ReferralsStackNavigator} />
    </Tab.Navigator>
  );
}

/**
 * ElectricianRoot — root stack for the authenticated electrician flow.
 * Wraps the bottom-tab navigator and adds Settings as a sibling screen
 * that can be pushed from any tab (via the ProfileAvatarButton in each
 * tab root's header). Settings is no longer a tab — it lives here.
 */
function ElectricianRootNavigator() {
  return (
    <ElectricianRoot.Navigator screenOptions={{ headerShown: false }}>
      <ElectricianRoot.Screen name="MainTabs" component={ElectricianTabs} />
      <ElectricianRoot.Screen name="Settings" component={SettingsStackNavigator} />
    </ElectricianRoot.Navigator>
  );
}

// ═══════ Root App Logic ═══════

function AppContent({ navigationRef }: { navigationRef: any }) {
  const { session, loading: authLoading, needsProfile, electrician, user, refreshProfile } = useAuth();
  const { loadElectricianBySlug } = useGuest();
  const [userRole, setUserRole] = useState<string | null>(null);
  const [roleChecked, setRoleChecked] = useState(false);
  // SPT-99 — sticky onboarding flag. Without this, the moment OnboardingFlow's
  // verifyEmail step flips verification_status='verified' and calls
  // refreshProfile, our gate `(needsProfile || !isVerified)` becomes false
  // mid-flow and OnboardingFlow gets unmounted before the user can finish
  // niceToMeet → businessName → serviceArea → companyLogo → notifications →
  // done. We latch this flag the first time onboarding is required and only
  // release it when OnboardingFlow's `onComplete` fires (the 'done' step's
  // "Let's Go" button) or when the session ends.
  const [onboardingActive, setOnboardingActive] = useState(false);

  // SPT-99 — latch onboardingActive whenever the gate first opens, and
  // release it only on session loss. The render-side gate uses the union
  // of (live conditions || latch), so OnboardingFlow stays mounted past
  // verifyEmail's refreshProfile until the user reaches done. Hooks live
  // here (not lower) so they sit above every early `return` in this
  // component — required for stable hook order across renders.
  //
  // SPT-99 v2 — only latch once we have a *resolved* profile signal.
  // During the brief window between session load and AuthContext's
  // checkAndFetchProfile completing, electrician is null and the default
  // needsProfile=false, which made the previous version conclude
  // !isVerified=true and latch — every relaunch dropped already-verified
  // users back into OnboardingFlow. Gate on either an explicit
  // needsProfile=true OR a loaded electrician row that's actually
  // unverified, so the loading window doesn't trip the latch.
  useEffect(() => {
    if (!session) return;
    const profileResolved = !!electrician || needsProfile;
    if (!profileResolved) return;
    const isVerified = electrician?.verification_status === 'verified';
    const needs = needsProfile || !isVerified;
    if (needs) setOnboardingActive(true);
  }, [session, needsProfile, electrician]);
  useEffect(() => {
    if (!session) setOnboardingActive(false);
  }, [session]);

  // Identify user in PostHog when session changes
  const posthog = usePostHog();
  useEffect(() => {
    if (!posthog) return;
    if (session?.user) {
      posthog.identify(session.user.id, {
        email: session.user.email ?? '',
        role: userRole || 'unknown',
      });
    } else {
      posthog.reset();
    }
  }, [session, userRole, posthog]);

  // Check stored role when session is available + ensure customer profile exists
  useEffect(() => {
    if (session?.user) {
      setRoleChecked(false);
      AsyncStorage.getItem('quotepilot_user_role').then(async (role) => {
        setUserRole(role);
        setRoleChecked(true);
        if (role === 'customer') {
          // Ensure a customer profile row exists
          const { data } = await supabase
            .from('customers')
            .select('id')
            .eq('id', session.user.id)
            .single();
          if (!data) {
            const name = session.user.user_metadata?.full_name || session.user.email?.split('@')[0] || 'Customer';
            await supabase.from('customers').insert({
              id: session.user.id,
              name,
              email: session.user.email ?? null,
              phone: null,
            });
          }
        }
      });
    } else {
      setUserRole(null);
      setRoleChecked(true);
      AsyncStorage.removeItem('quotepilot_user_role');
    }
  }, [session]);


  // Handle push notification taps — navigate to the right screen
  useEffect(() => {
    if (!Notifications) return;

    const sub = Notifications.addNotificationResponseReceivedListener((response: any) => {
      const data = response?.notification?.request?.content?.data;
      if (!data || !navigationRef.current) return;

      if (data.screen === 'CustomerInvoice' && data.jobId) {
        navigationRef.current.navigate('CustomerInvoice', { jobId: data.jobId });
      } else if (data.jobId && session) {
        // Electrician tapped a notification — go to job detail.
        // Path: ElectricianRoot → MainTabs → Jobs tab → JobsStack → JobDetail.
        navigationRef.current.navigate('MainTabs', {
          screen: 'Jobs',
          params: {
            screen: 'JobDetail',
            params: { job: { id: data.jobId } },
          },
        });
      }
    });

    return () => sub.remove();
  }, [session]);

  // Handle deep links: quotepilot.com/<slug> or quotepilot://<slug>
  //                    quotepilot.com/invite/<token> (SPT-41 referral magic link)
  useEffect(() => {
    async function handleDeepLink(event: { url: string }) {
      // SPT-41 — referral invite token. If the user isn't signed in yet,
      // stash it and AuthContext will claim it after auth completes. If
      // they're already signed in, claim immediately.
      const inviteToken = extractInviteTokenFromUrl(event.url);
      if (inviteToken) {
        const AS = require('@react-native-async-storage/async-storage').default;
        if (session) {
          try {
            const { supabase } = require('./src/lib/supabase');
            const { data } = await supabase.functions.invoke('claim-invite', {
              body: { invite_token: inviteToken },
            });
            const { Alert } = require('react-native');
            if (data?.ok) {
              Alert.alert(
                'Referred lead claimed',
                `${data.referrer_name} passed a lead to you — it's now in your Jobs tab.`,
              );
            } else if (data?.error) {
              Alert.alert("Couldn't claim invite", data.error);
            }
          } catch (e) {
            console.warn('[deep-link] claim-invite failed:', (e as Error).message);
          }
        } else {
          try {
            await AS.setItem('pending_invite_token', inviteToken);
          } catch {}
        }
        return;
      }

      const slug = extractSlugFromUrl(event.url);
      if (slug && !session) {
        const found = await loadElectricianBySlug(slug);
        if (found && navigationRef.current) {
          navigationRef.current.navigate('CustomerQuoteChoice');
        }
      }
    }

    // Handle the URL that opened the app (cold start)
    Linking.getInitialURL().then((url: string | null) => {
      if (url) handleDeepLink({ url });
    });

    // Handle URLs when app is already open
    const sub = Linking.addEventListener('url', handleDeepLink);
    return () => sub.remove();
  }, [session]);

  // SPT-88 follow-up: also wait for the electrician profile to load before
  // deciding what to render. Without this, there's a race where `electrician`
  // is briefly null while checkAndFetchProfile runs, the verification gate
  // fires (because !isVerified when electrician is null), OnboardingFlow
  // mounts on 'verifyEmail' and its auto-send effect pings Resend — even
  // for already-verified users.
  const profileStillLoading =
    !!session && userRole !== 'customer' && !electrician && !needsProfile;
  if (authLoading || (session && !roleChecked) || profileStillLoading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  // Customer role — skip electrician onboarding, go straight to customer flow
  if (session && userRole === 'customer') {
    return (
      <RootStack.Navigator screenOptions={{ headerShown: false }} initialRouteName="CustomerHome">
        <RootStack.Screen name="CustomerHome" component={CustomerHomeScreen} />
        <RootStack.Screen name="CustomerInbox" component={CustomerInboxScreen} />
        <RootStack.Screen name="CustomerQuoteChoice" component={CustomerQuoteChoiceScreen} />
        <RootStack.Screen name="LiveSession" component={LiveSessionScreen} options={{ gestureEnabled: false }} />
        <RootStack.Screen name="CustomerVoiceQuote" component={CustomerVoiceQuoteScreen} options={{ gestureEnabled: false }} />
        <RootStack.Screen name="ManualQuote" component={ManualQuoteScreen} />
        <RootStack.Screen name="QuoteReview" component={QuoteReviewScreen} />
        <RootStack.Screen name="CustomerInvoice" component={CustomerInvoiceScreen} />
        <RootStack.Screen name="CustomerJobDetail" component={CustomerJobDetailScreen} />
        <RootStack.Screen name="Feedback" component={FeedbackScreen} />
      </RootStack.Navigator>
    );
  }

  // Electrician role — keep onboarding mounted while the user still
  // needs to finish it. SPT-88: verification_status must be 'verified'
  // before main app renders; otherwise a fresh signup race-condition
  // unmounts OnboardingFlow before the 6-digit step can show.
  const isVerified = electrician?.verification_status === 'verified';
  const needsOnboarding = !!session && (needsProfile || !isVerified);

  if (session && (onboardingActive || needsOnboarding)) {
    return (
      <OnboardingFlow
        skipAuth
        onComplete={async () => {
          // Refresh profile so AuthContext picks up the new electricians row
          // and needsProfile becomes false → main app renders
          try {
            await refreshProfile();
          } catch {}
          setOnboardingActive(false);
        }}
      />
    );
  }
  if (session) return <ElectricianRootNavigator />;

  return (
    <RootStack.Navigator screenOptions={{ headerShown: false }} initialRouteName="ElectricianAuth">
      <RootStack.Screen name="CustomerLogin" component={CustomerLoginScreen} />
      <RootStack.Screen name="CustomerWelcome" component={CustomerWelcomeScreen} />
      <RootStack.Screen name="CustomerInbox" component={CustomerInboxScreen} />
      <RootStack.Screen name="CustomerQuoteChoice" component={CustomerQuoteChoiceScreen} />
      <RootStack.Screen
        name="LiveSession"
        component={LiveSessionScreen}
        options={{ gestureEnabled: false }}
      />
      <RootStack.Screen
        name="CustomerVoiceQuote"
        component={CustomerVoiceQuoteScreen}
        options={{ gestureEnabled: false }}
      />
      <RootStack.Screen name="ManualQuote" component={ManualQuoteScreen} />
      <RootStack.Screen name="QuoteReview" component={QuoteReviewScreen} />
      <RootStack.Screen name="CustomerInvoice" component={CustomerInvoiceScreen} />
      <RootStack.Screen name="Feedback" component={FeedbackScreen} />
      <RootStack.Screen name="ElectricianAuth" component={ElectricianAuthScreen} />
      <RootStack.Screen name="CustomerEmailLogin" component={CustomerEmailLoginScreen} />
      <RootStack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
      <RootStack.Screen name="CustomerHome" component={CustomerHomeScreen} />
      <RootStack.Screen name="CustomerJobDetail" component={CustomerJobDetailScreen} />
    </RootStack.Navigator>
  );
}

function ElectricianAuthScreen({ navigation }: { navigation: any }) {
  return (
    <OnboardingFlow
      onComplete={() => {}}
      onCustomer={() => navigation.navigate('CustomerLogin')}
      onSignIn={() => navigation.navigate('CustomerEmailLogin', { role: 'electrician' })}
    />
  );
}

const stripePublishableKey =
  process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? '';

function App() {
  // SPT-299 — Inter useFonts() removed. SF Pro is bundled in iOS, no
  // preload needed. SplashScreen hides immediately after the root layout
  // mounts instead of waiting for an async font load.
  const navigationRef = useNavigationContainerRef();
  const onLayoutRootView = useCallback(async () => {
    await SplashScreen.hideAsync();
  }, []);

  const content = (
    <ThemeProvider>
    <AuthProvider>
      <GuestProvider>
        {POSTHOG_API_KEY ? (
          <PHProvider
            apiKey={POSTHOG_API_KEY}
            // SPT-287 — disable event sending in dev builds so the
            // Metro console stops getting spammed with
            // PostHogFetchNetworkError when the host is unreachable
            // from the simulator. Production (TestFlight + App Store)
            // builds run with __DEV__ === false so prod telemetry is
            // unaffected.
            options={{ host: POSTHOG_HOST, disabled: __DEV__ }}
            autocapture={{
              captureScreens: false,
              captureTouches: true,
            }}
          >
            <NavigationContainer ref={navigationRef}>
              <ThemedStatusBar />
              <PostHogScreenTracker navigationRef={navigationRef} />
              <AppContent navigationRef={navigationRef} />
            </NavigationContainer>
          </PHProvider>
        ) : (
          <NavigationContainer ref={navigationRef}>
            <ThemedStatusBar />
            <AppContent navigationRef={navigationRef} />
          </NavigationContainer>
        )}
      </GuestProvider>
    </AuthProvider>
    </ThemeProvider>
  );

  return (
    <View style={{ flex: 1 }} onLayout={onLayoutRootView}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <ErrorBoundary>
          <SafeAreaProvider>
            {StripeProvider ? (
              <StripeProvider
                publishableKey={stripePublishableKey}
                merchantIdentifier="merchant.com.quotepilot"
              >
                {content}
              </StripeProvider>
            ) : (
              content
            )}
          </SafeAreaProvider>
        </ErrorBoundary>
      </GestureHandlerRootView>
    </View>
  );
}

export default App;

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.bg.screen,
  },
});
