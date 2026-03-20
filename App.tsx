import * as Sentry from '@sentry/react-native';
import React, { useEffect, useRef, useState, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NavigationContainer, useNavigationContainerRef } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';

let sentryInitialized = false;
try {
  const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN ?? '';
  if (dsn && !__DEV__) {
    Sentry.init({
      dsn,
      tracesSampleRate: 0.2,
      enableAutoSessionTracking: true,
      enableNativeFramesTracking: false,
      enabled: true,
    });
    sentryInitialized = true;
  }
} catch (e) {
  console.warn('[Sentry] Init failed:', e);
}
// Try to import expo-linking (may fail if Expo Go version doesn't match SDK)
let Linking: any = { createURL: (path: string) => path, addEventListener: () => ({ remove: () => {} }), getInitialURL: async () => null };
try {
  Linking = require('expo-linking');
} catch {
  console.log('[App] expo-linking native module not available');
}
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import {
  useFonts,
  Inter_300Light,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
  Inter_900Black,
} from '@expo-google-fonts/inter';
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
import { registerPushToken, setupNotificationListeners } from './src/lib/notifications';
import { GuestProvider, useGuest } from './src/contexts/GuestContext';
import LoginScreen from './src/screens/LoginScreen';
import SignUpScreen from './src/screens/SignUpScreen';
import CustomerWelcomeScreen from './src/screens/CustomerWelcomeScreen';
import CustomerQuoteChoiceScreen from './src/screens/CustomerQuoteChoiceScreen';
import NewQuoteScreen from './src/screens/NewQuoteScreen';
import LiveSessionScreen from './src/screens/LiveSessionScreen';
import ManualQuoteScreen from './src/screens/ManualQuoteScreen';
import QuoteReviewScreen from './src/screens/QuoteReviewScreen';
import SupportScreen from './src/screens/SupportScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import JobsListScreen from './src/screens/JobsListScreen';
import JobDetailScreen from './src/screens/JobDetailScreen';
import ReminderScreen from './src/screens/ReminderScreen';
import TrainAIScreen from './src/screens/TrainAIScreen';
import FeedbackScreen from './src/screens/FeedbackScreen';
import CompleteProfileScreen from './src/screens/CompleteProfileScreen';
import OnboardingScreen from './src/screens/OnboardingScreen';
import WalkthroughScreen from './src/screens/WalkthroughScreen';
import EICRListScreen from './src/screens/EICRListScreen';
import EICRSectionHubScreen from './src/screens/EICRSectionHubScreen';
import EICRSessionScreen from './src/screens/EICRSessionScreen';
import EICRReviewScreen from './src/screens/EICRReviewScreen';
import EICRCameraScanScreen from './src/screens/EICRCameraScanScreen';
import EICRFieldFillScreen from './src/screens/EICRFieldFillScreen';
import EICRVoiceCaptureScreen from './src/screens/EICRVoiceCaptureScreen';
import CustomerVoiceQuoteScreen from './src/screens/CustomerVoiceQuoteScreen';
import OfficialQuoteScreen from './src/screens/OfficialQuoteScreen';
import CustomerInvoiceScreen from './src/screens/CustomerInvoiceScreen';
import CustomerInboxScreen from './src/screens/CustomerInboxScreen';
import { colors } from './src/constants/colors';
import { extractSlugFromUrl } from './src/lib/deep-link';
import ErrorBoundary from './src/components/ErrorBoundary';
import FloatingTabBar from './src/components/FloatingTabBar';

SplashScreen.preventAutoHideAsync();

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
const QuoteStack = createNativeStackNavigator();
const JobsStack = createNativeStackNavigator();
const EICRStack = createNativeStackNavigator();
const SettingsStack = createNativeStackNavigator();
// ═══════ Electrician Flow (authenticated) ═══════

function QuoteStackNavigator() {
  return (
    <QuoteStack.Navigator screenOptions={{ headerShown: false }}>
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
      <QuoteStack.Screen name="QuoteReview" component={QuoteReviewScreen} />
    </QuoteStack.Navigator>
  );
}

function JobsStackNavigator() {
  return (
    <JobsStack.Navigator screenOptions={{ headerShown: false }}>
      <JobsStack.Screen name="JobsList" component={JobsListScreen} />
      <JobsStack.Screen name="JobDetail" component={JobDetailScreen} />
      <JobsStack.Screen name="OfficialQuote" component={OfficialQuoteScreen} />
      <JobsStack.Screen name="Reminder" component={ReminderScreen} />
    </JobsStack.Navigator>
  );
}

function EICRStackNavigator() {
  return (
    <EICRStack.Navigator screenOptions={{ headerShown: false }}>
      <EICRStack.Screen name="EICRList" component={EICRListScreen} />
      <EICRStack.Screen name="EICRSectionHub" component={EICRSectionHubScreen} />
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
    </EICRStack.Navigator>
  );
}

function SettingsStackNavigator() {
  return (
    <SettingsStack.Navigator screenOptions={{ headerShown: false }}>
      <SettingsStack.Screen name="SettingsHome" component={SettingsScreen} />
      <SettingsStack.Screen name="TrainAI" component={TrainAIScreen} />
      <SettingsStack.Screen
        name="TestLiveSession"
        component={LiveSessionScreen}
        options={{ gestureEnabled: false }}
      />
      <SettingsStack.Screen name="QuoteReview" component={QuoteReviewScreen} />
      <SettingsStack.Screen name="Support" component={SupportScreen} />
    </SettingsStack.Navigator>
  );
}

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
      screenOptions={{ headerShown: false }}
    >
      <Tab.Screen name="Quote" component={QuoteStackNavigator} />
      <Tab.Screen name="Certs" component={EICRStackNavigator} />
      <Tab.Screen name="Jobs" component={JobsStackNavigator} />
      <Tab.Screen name="Settings" component={SettingsStackNavigator} />
    </Tab.Navigator>
  );
}

// ═══════ Root App Logic ═══════

function AppContent({ navigationRef }: { navigationRef: any }) {
  const { session, loading: authLoading, needsProfile, needsOnboarding, user } = useAuth();
  const { loadElectricianBySlug } = useGuest();
  const [needsWalkthrough, setNeedsWalkthrough] = useState<boolean | null>(null);

  // Check walkthrough status when user is available
  useEffect(() => {
    if (!user?.id) {
      setNeedsWalkthrough(null);
      return;
    }
    AsyncStorage.getItem(`@quotepilot:walkthrough_seen:${user.id}`).then((value) => {
      setNeedsWalkthrough(value !== 'true');
    });
  }, [user?.id]);

  const handleWalkthroughComplete = useCallback(async () => {
    if (user?.id) {
      await AsyncStorage.setItem(`@quotepilot:walkthrough_seen:${user.id}`, 'true');
    }
    setNeedsWalkthrough(false);
  }, [user?.id]);

  // Handle push notification taps — navigate to the right screen
  useEffect(() => {
    if (!Notifications) return;

    const sub = Notifications.addNotificationResponseReceivedListener((response: any) => {
      const data = response?.notification?.request?.content?.data;
      if (!data || !navigationRef.current) return;

      if (data.screen === 'CustomerInvoice' && data.jobId) {
        navigationRef.current.navigate('CustomerInvoice', { jobId: data.jobId });
      } else if (data.jobId && session) {
        // Electrician tapped a notification — go to job detail
        navigationRef.current.navigate('Jobs', {
          screen: 'JobDetail',
          params: { job: { id: data.jobId } },
        });
      }
    });

    return () => sub.remove();
  }, [session]);

  // Handle deep links: quotepilot.com/<slug> or quotepilot://<slug>
  useEffect(() => {
    async function handleDeepLink(event: { url: string }) {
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

  if (authLoading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (session && needsProfile) return <CompleteProfileScreen />;
  if (session && needsOnboarding) return <OnboardingScreen />;
  if (session && needsWalkthrough) return <WalkthroughScreen onComplete={handleWalkthroughComplete} />;
  if (session) return <ElectricianTabs />;

  return (
    <RootStack.Navigator screenOptions={{ headerShown: false }} initialRouteName="CustomerWelcome">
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
    </RootStack.Navigator>
  );
}

function ElectricianAuthScreen({ navigation }: { navigation: any }) {
  const [screen, setScreen] = useState<'login' | 'signup'>('login');

  const handleBack = () => navigation.goBack();

  if (screen === 'signup') {
    return <SignUpScreen onSwitchToLogin={() => setScreen('login')} onBack={handleBack} />;
  }
  return <LoginScreen onSwitchToSignUp={() => setScreen('signup')} onBack={handleBack} />;
}

const stripePublishableKey =
  process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? '';

function App() {
  const [fontsLoaded] = useFonts({
    Inter_300Light,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
    Inter_900Black,
  });
  const navigationRef = useNavigationContainerRef();
  const onLayoutRootView = useCallback(async () => {
    if (fontsLoaded) {
      await SplashScreen.hideAsync();
    }
  }, [fontsLoaded]);

  if (!fontsLoaded) {
    return null;
  }

  const content = (
    <AuthProvider>
      <GuestProvider>
        <NavigationContainer ref={navigationRef}>
          <StatusBar style="dark" />
          <AppContent navigationRef={navigationRef} />
        </NavigationContainer>
      </GuestProvider>
    </AuthProvider>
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

export default sentryInitialized ? Sentry.wrap(App) : App;

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.bg.screen,
  },
});
