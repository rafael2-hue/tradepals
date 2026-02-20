import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
  Share,
  Linking,
} from 'react-native';
import { Camera } from 'expo-camera';
import { Audio } from 'expo-av';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../constants/colors';
import { useAuth } from '../contexts/AuthContext';

function SettingRow({ label, value, onPress }: { label: string; value?: string; onPress?: () => void }) {
  return (
    <TouchableOpacity
      style={styles.row}
      onPress={onPress}
      disabled={!onPress}
    >
      <Text style={styles.rowLabel}>{label}</Text>
      <View style={styles.rowRight}>
        {value !== undefined && <Text style={styles.rowValue}>{value}</Text>}
        {onPress && <Text style={styles.chevron}>&rsaquo;</Text>}
      </View>
    </TouchableOpacity>
  );
}

function ToggleRow({ label, value, onToggle }: { label: string; value: boolean; onToggle: () => void }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onToggle}
        trackColor={{ false: colors.border.light, true: colors.status.success }}
        thumbColor={colors.white}
        ios_backgroundColor={colors.border.light}
      />
    </View>
  );
}

export default function SettingsScreen({ navigation }: { navigation: any }) {
  const { electrician, signOut } = useAuth();
  const [notifications, setNotifications] = useState(true);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <Text style={styles.pageTitle}>Settings</Text>
        <Text style={styles.sectionHeader}>AI</Text>
        <View style={styles.group}>
          <SettingRow label="Train Your AI" onPress={() => navigation.navigate('TrainAI')} />
          <View style={styles.separator} />
          <SettingRow
            label="Test Your AI"
            onPress={async () => {
              const camResult = await Camera.requestCameraPermissionsAsync();
              if (!camResult.granted) {
                Alert.alert(
                  'Camera Required',
                  'Camera access is needed for the AI session.',
                  [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Open Settings', onPress: () => Linking.openSettings() },
                  ],
                );
                return;
              }
              const micResult = await Audio.requestPermissionsAsync();
              if (!micResult.granted) {
                Alert.alert(
                  'Microphone Required',
                  'Microphone access is needed for the AI session.',
                  [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Open Settings', onPress: () => Linking.openSettings() },
                  ],
                );
                return;
              }
              navigation.navigate('TestLiveSession', { testMode: true });
            }}
          />
        </View>
        <Text style={styles.footnote}>
          Set pricing, deposit rules, services, and custom instructions. Test how your AI performs before sharing with customers.
        </Text>

        <Text style={styles.sectionHeader}>YOUR LINK</Text>
        <View style={styles.group}>
          <SettingRow
            label="Your Quote Code"
            value={electrician?.slug ?? undefined}
            onPress={() => {
              if (electrician?.slug) {
                Share.share({
                  message: `Get a free instant quote for your electrical work: https://quotepilot.com/${electrician.slug}`,
                  url: `https://quotepilot.com/${electrician.slug}`,
                });
              }
            }}
          />
        </View>
        <Text style={styles.footnote}>
          Share this link with customers so they can get an instant AI quote.
        </Text>

        <Text style={styles.sectionHeader}>ACCOUNT</Text>
        <View style={styles.group}>
          <SettingRow
            label="Your Details"
            onPress={() => {
              Alert.alert(
                'Your Details',
                [
                  `Business: ${electrician?.business_name ?? 'Not set'}`,
                  `Name: ${electrician?.contact_name ?? 'Not set'}`,
                  `Email: ${electrician?.email ?? 'Not set'}`,
                  `Phone: ${electrician?.phone ?? 'Not set'}`,
                ].join('\n'),
              );
            }}
          />
          <View style={styles.separator} />
          <SettingRow
            label="Saved Addresses"
            onPress={() => {
              Alert.alert('Coming Soon', 'Saved addresses will be available in a future update.');
            }}
          />
        </View>

        <Text style={styles.sectionHeader}>NOTIFICATIONS</Text>
        <View style={styles.group}>
          <ToggleRow
            label="Push Notifications"
            value={notifications}
            onToggle={() => setNotifications(!notifications)}
          />
        </View>
        <Text style={styles.footnote}>
          Get notified when your quote is ready.
        </Text>

        <Text style={styles.sectionHeader}>ABOUT</Text>
        <View style={styles.group}>
          <SettingRow label="Terms of Service" onPress={() => Linking.openURL('https://quotepilot.com/terms')} />
          <View style={styles.separator} />
          <SettingRow label="Privacy Policy" onPress={() => Linking.openURL('https://quotepilot.com/privacy')} />
          <View style={styles.separator} />
          <SettingRow label="Version" value="1.0.0" />
        </View>

        <View style={{ marginTop: 32 }}>
          <View style={styles.group}>
            <TouchableOpacity
              style={styles.row}
              onPress={() => Alert.alert('Sign Out', 'Are you sure?', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Sign Out', style: 'destructive', onPress: signOut },
              ])}
            >
              <Text style={styles.signOut}>Sign Out</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>{electrician?.business_name ?? 'My Business'}</Text>
          <Text style={styles.footerSub}>Powered by QuotePilot</Text>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg.grouped,
  },
  scroll: {
    flex: 1,
    backgroundColor: colors.bg.grouped,
  },
  scrollContent: {
    paddingTop: 16,
  },
  pageTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: colors.text.primary,
    paddingHorizontal: 20,
    marginBottom: 8,
  },
  sectionHeader: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text.secondary,
    letterSpacing: 0.5,
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 8,
  },
  group: {
    backgroundColor: colors.white,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.light,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    minHeight: 44,
  },
  rowLabel: {
    fontSize: 17,
    color: colors.text.primary,
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowValue: {
    fontSize: 17,
    color: colors.text.secondary,
    marginRight: 4,
  },
  chevron: {
    fontSize: 24,
    color: colors.text.tertiary,
    fontWeight: '300',
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border.light,
    marginLeft: 20,
  },
  footnote: {
    fontSize: 13,
    color: colors.text.secondary,
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  signOut: {
    fontSize: 17,
    color: colors.status.error,
  },
  footer: {
    alignItems: 'center',
    paddingTop: 32,
  },
  footerText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text.secondary,
  },
  footerSub: {
    fontSize: 13,
    color: colors.text.tertiary,
    marginTop: 4,
  },
});
