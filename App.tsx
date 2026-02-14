import React, { useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';

import { AuthProvider, useAuth } from './src/contexts/AuthContext';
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
import { colors } from './src/constants/colors';

Notifications.setNotificationHandler({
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

function ElectricianTabs() {
  useEffect(() => {
    async function setupNotifications() {
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;

      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }

      if (finalStatus !== 'granted') return;

      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('quotes', {
          name: 'Quotes',
          importance: Notifications.AndroidImportance.HIGH,
          sound: 'default',
        });
      }
    }

    setupNotifications();
  }, []);

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.text.secondary,
        tabBarStyle: {
          backgroundColor: colors.white,
          borderTopColor: colors.border.light,
          borderTopWidth: StyleSheet.hairlineWidth,
          height: 84,
          paddingBottom: 28,
          paddingTop: 8,
        },
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '500',
        },
      }}
    >
      <Tab.Screen
        name="Quote"
        component={QuoteStackNavigator}
        options={{
          tabBarLabel: 'Get Quote',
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
        name="Support"
        component={SupportScreen}
        options={{
          tabBarLabel: 'Support',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="chatbubbles-outline" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Settings"
        component={SettingsScreen}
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
  const { session, loading: authLoading } = useAuth();
  const { isGuest } = useGuest();

  if (authLoading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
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
      <RootStack.Screen name="ElectricianAuth" component={ElectricianAuthScreen} />
    </RootStack.Navigator>
  );
}

function ElectricianAuthScreen() {
  const [screen, setScreen] = useState<'login' | 'signup'>('login');

  if (screen === 'signup') {
    return <SignUpScreen onSwitchToLogin={() => setScreen('login')} />;
  }
  return <LoginScreen onSwitchToSignUp={() => setScreen('signup')} />;
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <GuestProvider>
          <NavigationContainer>
            <StatusBar style="dark" />
            <AppContent />
          </NavigationContainer>
        </GuestProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.bg.primary,
  },
});
