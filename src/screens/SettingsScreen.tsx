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
  Clipboard,
} from 'react-native';
import { Camera } from 'expo-camera';
import { Audio } from 'expo-av';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../constants/colors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { useAuth } from '../contexts/AuthContext';

function SettingRow({ label, value, onPress }: { label: string; value?: string; onPress?: () => void }) {
  return (
    <TouchableOpacity
      style={styles.row}
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={onPress ? 0.5 : 1}
    >
      <Text style={styles.rowLabel}>{label}</Text>
      <View style={styles.rowRight}>
        {value !== undefined && <Text style={styles.rowValue}>{value}</Text>}
        {onPress && (
          <Ionicons
            name="chevron-forward"
            size={18}
            color={colors.text.tertiary}
            style={{ marginLeft: spacing.xs }}
          />
        )}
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
        trackColor={{ false: '#E8E8E8', true: '#181818' }}
        thumbColor={colors.white}
        ios_backgroundColor="#E8E8E8"
      />
    </View>
  );
}

function SectionTitle({ children }: { children: string }) {
  return <Text style={styles.sectionHeader}>{children}</Text>;
}

export default function SettingsScreen({ navigation }: { navigation: any }) {
  const { electrician, signOut } = useAuth();
  const [notifications, setNotifications] = useState(true);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Page Title */}
        <Text style={styles.pageTitle}>Settings</Text>

        {/* AI Section */}
        <SectionTitle>AI</SectionTitle>
        <View style={styles.card}>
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

        {/* Your Link Section */}
        <SectionTitle>YOUR LINK</SectionTitle>
        <View style={styles.card}>
          <SettingRow
            label="Your Quote Code"
            value={electrician?.slug ?? undefined}
            onPress={() => {
              if (electrician?.slug) {
                Alert.alert('Quote Code', electrician.slug, [
                  {
                    text: 'Copy Code',
                    onPress: () => {
                      Clipboard.setString(electrician.slug!);
                      Alert.alert('Copied!', 'Quote code copied to clipboard.');
                    },
                  },
                  {
                    text: 'Share Link',
                    onPress: () => {
                      Share.share({
                        message: `Get a free instant quote for your electrical work: https://quotepilot.com/${electrician.slug}`,
                        url: `https://quotepilot.com/${electrician.slug}`,
                      });
                    },
                  },
                  { text: 'Cancel', style: 'cancel' },
                ]);
              }
            }}
          />
        </View>
        <Text style={styles.footnote}>
          Share this link with customers so they can get an instant AI quote.
        </Text>

        {/* Account Section */}
        <SectionTitle>ACCOUNT</SectionTitle>
        <View style={styles.card}>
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

        {/* Notifications Section */}
        <SectionTitle>NOTIFICATIONS</SectionTitle>
        <View style={styles.card}>
          <ToggleRow
            label="Push Notifications"
            value={notifications}
            onToggle={() => setNotifications(!notifications)}
          />
        </View>
        <Text style={styles.footnote}>
          Get notified when your quote is ready.
        </Text>

        {/* Help Section */}
        <SectionTitle>HELP</SectionTitle>
        <View style={styles.card}>
          <SettingRow label="Help & Support" onPress={() => navigation.navigate('Support')} />
        </View>

        {/* About Section */}
        <SectionTitle>ABOUT</SectionTitle>
        <View style={styles.card}>
          <SettingRow label="Terms of Service" onPress={() => Linking.openURL('https://quotepilot.com/terms')} />
          <View style={styles.separator} />
          <SettingRow label="Privacy Policy" onPress={() => Linking.openURL('https://quotepilot.com/privacy')} />
          <View style={styles.separator} />
          <SettingRow label="Version" value="1.0.0" />
        </View>

        {/* Sign Out */}
        <View style={{ marginTop: spacing.xxxl }}>
          <TouchableOpacity
            style={styles.signOutButton}
            activeOpacity={0.7}
            onPress={() => Alert.alert('Sign Out', 'Are you sure?', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Sign Out', style: 'destructive', onPress: signOut },
            ])}
          >
            <Text style={styles.signOutText}>Sign Out</Text>
          </TouchableOpacity>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerBusiness}>{electrician?.business_name ?? 'My Business'}</Text>
          <Text style={styles.footerPowered}>Powered by QuotePilot</Text>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg.screen,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xxxl,
  },
  pageTitle: {
    ...typography.h1,
    color: colors.text.primary,
    paddingHorizontal: layout.screenPadding,
    marginBottom: spacing.sm,
  },
  sectionHeader: {
    ...typography.overline,
    color: colors.text.tertiary,
    paddingHorizontal: layout.screenPadding,
    paddingTop: layout.sectionGap,
    paddingBottom: spacing.md,
  },
  card: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    marginHorizontal: layout.screenPadding,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.light,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: layout.cardPadding,
    paddingVertical: spacing.lg,
    minHeight: 52,
  },
  rowLabel: {
    ...typography.body,
    color: colors.text.primary,
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowValue: {
    ...typography.bodySm,
    color: colors.text.secondary,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border.light,
    marginLeft: layout.cardPadding,
  },
  footnote: {
    ...typography.caption,
    color: colors.text.tertiary,
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.sm,
    lineHeight: 19,
  },
  signOutButton: {
    marginHorizontal: layout.screenPadding,
    height: layout.buttonHeight,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.status.error,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg.screen,
  },
  signOutText: {
    ...typography.button,
    color: colors.status.error,
  },
  footer: {
    alignItems: 'center',
    paddingTop: spacing.xxxl,
  },
  footerBusiness: {
    ...typography.labelSm,
    color: colors.text.secondary,
  },
  footerPowered: {
    ...typography.caption,
    color: colors.text.tertiary,
    marginTop: spacing.xs,
  },
});
