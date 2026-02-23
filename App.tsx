import React, { useEffect, useState, useCallback } from 'react';
import { NavigationContainer } from '@react-navigation/native';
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
import { ActivityIndicator, Platform, StyleSheet, View, Text } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import * as SplashScreen from 'expo-splash-screen';
import {
  useFonts,
  Mulish_300Light,
  Mulish_400Regular,
  Mulish_500Medium,
  Mulish_600SemiBold,
  Mulish_700Bold,
  Mulish_800ExtraBold,
  Mulish_900Black,
} from '@expo-google-fonts/mulish';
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
import TrainAIScreen from './src/screens/TrainAIScreen';
import FeedbackScreen from './src/screens/FeedbackScreen';
import CompleteProfileScreen from './src/screens/CompleteProfileScreen';
import OnboardingScreen from './src/screens/OnboardingScreen';
import EICRListScreen from './src/screens/EICRListScreen';
import EICRSectionHubScreen from './src/screens/EICRSectionHubScreen';
import EICRSessionScreen from './src/screens/EICRSessionScreen';
import EICRReviewScreen from './src/screens/EICRReviewScreen';
import EICRCameraScanScreen from './src/screens/EICRCameraScanScreen';
import { colors } from './src/constants/colors';
import { extractSlugFromUrl } from './src/lib/deep-link';
import ErrorBoundary from './src/components/ErrorBoundary';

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
const CustomerStack = createNativeStackNavigator();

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

function TabBarBackground() {
  return (
    <BlurView
      intensity={80}
      tint={Platform.OS === 'ios' ? 'systemChromeMaterial' : 'light'}
      style={StyleSheet.absoluteFill}
    />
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
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.nav.activeIcon,
        tabBarInactiveTintColor: colors.nav.inactiveIcon,
        tabBarBackground: () => <TabBarBackground />,
        tabBarStyle: {
          position: 'absolute',
          backgroundColor: 'transparent',
          borderTopWidth: 0,
          elevation: 0,
          height: 84,
          paddingBottom: 28,
          paddingTop: 8,
        },
        tabBarLabelStyle: {
          fontSize: 10,
          fontFamily: 'Mulish_600SemiBold',
        },
      }}
    >
      <Tab.Screen
        name="Quote"
        component={QuoteStackNavigator}
        options={{
          tabBarLabel: 'Quote',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="cash-outline" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="EICR"
        component={EICRStackNavigator}
        options={{
          tabBarLabel: 'EICR',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="document-text-outline" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Jobs"
        component={JobsStackNavigator}
        options={{
          tabBarLabel: 'Jobs',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="briefcase-outline" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Settings"
        component={SettingsStackNavigator}
        options={{
          tabBarLabel: 'Settings',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="settings-outline" size={size} color={color} />
          ),
        }}
      />
    </Tab.Navigator>
  );
}

// ═══════ Customer Guest Flow (no auth) ═══════

function CustomerGuestStack() {
  return (
    <CustomerStack.Navigator screenOptions={{ headerShown: false }}>
      <CustomerStack.Screen name="CustomerQuoteChoice" component={CustomerQuoteChoiceScreen} />
      <CustomerStack.Screen
        name="LiveSession"
        component={LiveSessionScreen}
        options={{ gestureEnabled: false }}
      />
      <CustomerStack.Screen name="ManualQuote" component={ManualQuoteScreen} />
      <CustomerStack.Screen name="QuoteReview" component={QuoteReviewScreen} />
      <CustomerStack.Screen name="Feedback" component={FeedbackScreen} />
    </CustomerStack.Navigator>
  );
}

// ═══════ Auth Gate (login/signup for electricians) ═══════

function AuthGate({ onSwitchToCustomer }: { onSwitchToCustomer: () => void }) {
  const [screen, setScreen] = useState<'login' | 'signup'>('login');

  if (screen === 'signup') {
    return <SignUpScreen onSwitchToLogin={() => setScreen('login')} />;
  }
  return <LoginScreen onSwitchToSignUp={() => setScreen('signup')} />;
}

// ═══════ Root App Logic ═══════

function AppContent() {
  const { session, loading: authLoading, needsProfile, needsOnboarding } = useAuth();
  const { isGuest, loadElectricianBySlug } = useGuest();

  // Handle deep links: quotepilot.com/<slug> or quotepilot://<slug>
  useEffect(() => {
    function handleDeepLink(event: { url: string }) {
      const slug = extractSlugFromUrl(event.url);
      if (slug && !session) {
        loadElectricianBySlug(slug);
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

  // Signed in but needs to complete profile (social auth first-time user)
  if (session && needsProfile) {
    return <CompleteProfileScreen />;
  }

  // Signed in but hasn't completed onboarding wizard
  if (session && needsOnboarding) {
    return <OnboardingScreen />;
  }

  // Electrician is logged in → show electrician dashboard
  if (session) {
    return <ElectricianTabs />;
  }

  // Customer has loaded an electrician → show guest quote flow
  if (isGuest) {
    return <CustomerGuestStack />;
  }

  // No session, no guest → show welcome screen (entry point for both flows)
  return (
    <RootStack.Navigator screenOptions={{ headerShown: false }}>
      <RootStack.Screen name="CustomerWelcome" component={CustomerWelcomeScreen} />
      <RootStack.Screen name="CustomerQuoteChoice" component={CustomerQuoteChoiceScreen} />
      <RootStack.Screen
        name="LiveSession"
        component={LiveSessionScreen}
        options={{ gestureEnabled: false }}
      />
      <RootStack.Screen name="ManualQuote" component={ManualQuoteScreen} />
      <RootStack.Screen name="QuoteReview" component={QuoteReviewScreen} />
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

export default function App() {
  const [fontsLoaded] = useFonts({
    Mulish_300Light,
    Mulish_400Regular,
    Mulish_500Medium,
    Mulish_600SemiBold,
    Mulish_700Bold,
    Mulish_800ExtraBold,
    Mulish_900Black,
  });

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
        <NavigationContainer>
          <StatusBar style="dark" />
          <AppContent />
        </NavigationContainer>
      </GuestProvider>
    </AuthProvider>
  );

  return (
    <GestureHandlerRootView style={{ flex: 1 }} onLayout={onLayoutRootView}>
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
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.bg.screen,
  },
});
