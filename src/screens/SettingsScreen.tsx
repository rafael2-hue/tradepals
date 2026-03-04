import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Alert,
  Share,
  Linking,
  TouchableOpacity,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { Camera } from 'expo-camera';
import { Audio } from 'expo-av';
import { colors } from '../constants/colors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { useAuth } from '../contexts/AuthContext';
import { ScreenContainer, SectionHeader, SettingsGroup, SettingsRow } from '../components/ui';

export default function SettingsScreen({ navigation }: { navigation: any }) {
  const { electrician, signOut } = useAuth();
  const [notifications, setNotifications] = useState(true);

  return (
    <ScreenContainer
      edges={['top']}
      contentContainerStyle={styles.scrollContent}
    >
      {/* Page Title */}
      <Text style={styles.pageTitle}>Settings</Text>

      {/* Navy Profile Card */}
      <View style={styles.profileCard}>
        <View style={styles.profileInfo}>
          <Text style={styles.profileBusiness}>
            {electrician?.business_name ?? 'My Business'}
          </Text>
          <Text style={styles.profileContact}>
            {electrician?.contact_name ?? 'Not set'}
          </Text>
          {electrician?.slug ? (
            <Text style={styles.slugText} numberOfLines={1}>
              {electrician.slug}
            </Text>
          ) : null}
        </View>
        <TouchableOpacity
          style={styles.shareButton}
          activeOpacity={0.7}
          onPress={() => {
            if (electrician?.slug) {
              Share.share({
                message: `Get a free instant quote for your electrical work: https://quotepilot.com/${electrician.slug}`,
                url: `https://quotepilot.com/${electrician.slug}`,
              });
            }
          }}
        >
          <Ionicons name="share-outline" size={16} color={colors.white} />
          <Text style={styles.shareButtonText}>Share Link</Text>
        </TouchableOpacity>
      </View>

      {/* AI Section */}
      <SectionHeader
        title="AI"
        style={{ paddingHorizontal: layout.screenPadding, paddingTop: layout.sectionGap }}
      />
      <SettingsGroup>
        <SettingsRow label="Train Your AI" onPress={() => navigation.navigate('TrainAI')} />
        <SettingsRow
          label="Test Your AI"
          separator={false}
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
      </SettingsGroup>
      <Text style={styles.footnote}>
        Set pricing, deposit rules, services, and custom instructions. Test how your AI performs before sharing with customers.
      </Text>

      {/* Your Link Section */}
      <SectionHeader
        title="YOUR LINK"
        style={{ paddingHorizontal: layout.screenPadding, paddingTop: layout.sectionGap }}
      />
      <SettingsGroup>
        <SettingsRow
          label="Your Quote Code"
          value={electrician?.slug ?? undefined}
          separator={false}
          onPress={() => {
            if (electrician?.slug) {
              Alert.alert('Quote Code', electrician.slug, [
                {
                  text: 'Copy Code',
                  onPress: () => {
                    Clipboard.setStringAsync(electrician.slug!);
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
      </SettingsGroup>
      <Text style={styles.footnote}>
        Share this link with customers so they can get an instant AI quote.
      </Text>

      {/* Account Section — now includes Sign Out */}
      <SectionHeader
        title="ACCOUNT"
        style={{ paddingHorizontal: layout.screenPadding, paddingTop: layout.sectionGap }}
      />
      <SettingsGroup>
        <SettingsRow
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
        <SettingsRow
          label="Saved Addresses"
          onPress={() => {
            Alert.alert('Coming Soon', 'Saved addresses will be available in a future update.');
          }}
        />
        <SettingsRow
          label="Sign Out"
          destructive
          onPress={() => Alert.alert('Sign Out', 'Are you sure?', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Sign Out', style: 'destructive', onPress: signOut },
          ])}
          showChevron={false}
          separator={false}
        />
      </SettingsGroup>

      {/* Notifications Section */}
      <SectionHeader
        title="NOTIFICATIONS"
        style={{ paddingHorizontal: layout.screenPadding, paddingTop: layout.sectionGap }}
      />
      <SettingsGroup>
        <SettingsRow
          label="Push Notifications"
          switchValue={notifications}
          onSwitchChange={() => setNotifications(!notifications)}
          showChevron={false}
          separator={false}
        />
      </SettingsGroup>
      <Text style={styles.footnote}>
        Get notified when your quote is ready.
      </Text>

      {/* Help Section */}
      <SectionHeader
        title="HELP"
        style={{ paddingHorizontal: layout.screenPadding, paddingTop: layout.sectionGap }}
      />
      <SettingsGroup>
        <SettingsRow label="Help & Support" separator={false} onPress={() => navigation.navigate('Support')} />
      </SettingsGroup>

      {/* About Section */}
      <SectionHeader
        title="ABOUT"
        style={{ paddingHorizontal: layout.screenPadding, paddingTop: layout.sectionGap }}
      />
      <SettingsGroup>
        <SettingsRow label="Terms of Service" onPress={() => Linking.openURL('https://quotepilot.com/terms')} />
        <SettingsRow label="Privacy Policy" onPress={() => Linking.openURL('https://quotepilot.com/privacy')} />
        <SettingsRow label="Version" value="1.0.0" separator={false} />
      </SettingsGroup>

      {/* Footer */}
      <View style={styles.footer}>
        <Text style={styles.footerBusiness}>{electrician?.business_name ?? 'My Business'}</Text>
        <Text style={styles.footerPowered}>Powered by QuotePilot</Text>
      </View>

      <View style={{ height: 40 }} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xxxl,
  },
  pageTitle: {
    ...typography.h1,
    color: colors.text.primary,
    marginBottom: spacing.lg,
  },

  /* Profile Card */
  profileCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: colors.border.light,
    ...shadows.md,
  },
  profileInfo: {
    flex: 1,
    marginRight: spacing.md,
  },
  profileBusiness: {
    ...typography.h3,
    color: colors.text.primary,
  },
  profileContact: {
    ...typography.bodySm,
    color: colors.text.secondary,
    marginTop: spacing.xs,
  },
  slugText: {
    ...typography.caption,
    color: colors.text.tertiary,
    marginTop: spacing.sm,
  },
  shareButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.accent,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm + 2,
    borderRadius: radii.md,
    gap: spacing.sm,
  },
  shareButtonText: {
    ...typography.buttonSm,
    color: colors.white,
  },

  /* Footnote */
  footnote: {
    ...typography.caption,
    color: colors.text.tertiary,
    paddingTop: spacing.sm,
    lineHeight: 19,
  },

  /* Footer */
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
