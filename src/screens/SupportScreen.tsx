import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../constants/colors';
import { useAuth } from '../contexts/AuthContext';

function Row({ label, value, onPress }: { label: string; value: string; onPress?: () => void }) {
  return (
    <TouchableOpacity
      style={styles.row}
      onPress={onPress}
      disabled={!onPress}
    >
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={[styles.rowValue, onPress && styles.rowValueLink]}>{value}</Text>
    </TouchableOpacity>
  );
}

export default function SupportScreen() {
  const { electrician } = useAuth();
  const phone = electrician?.phone;
  const email = electrician?.email;
  const businessName = electrician?.business_name ?? 'QuotePilot';

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <Text style={styles.pageTitle}>Support</Text>

        <Text style={styles.sectionHeader}>CONTACT</Text>
        <View style={styles.group}>
          {phone ? (
            <>
              <Row
                label="Phone"
                value={phone}
                onPress={() => Linking.openURL(`tel:${phone.replace(/\s/g, '')}`)}
              />
              <View style={styles.separator} />
            </>
          ) : null}
          {email ? (
            <Row
              label="Email"
              value={email}
              onPress={() => Linking.openURL(`mailto:${email}`)}
            />
          ) : null}
          {!phone && !email && (
            <View style={styles.row}>
              <Text style={styles.rowLabel}>No contact details set</Text>
            </View>
          )}
        </View>

        <Text style={styles.sectionHeader}>HELP</Text>
        <View style={styles.group}>
          <Row label="App Version" value="1.0.0" />
          <View style={styles.separator} />
          <Row
            label="Report an Issue"
            value=""
            onPress={() => Linking.openURL('mailto:support@quotepilot.com?subject=App%20Issue')}
          />
        </View>
        <Text style={styles.footnote}>
          Need help? Email us and we'll get back to you within 24 hours.
        </Text>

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
  },
  rowLabel: {
    fontSize: 17,
    color: colors.text.primary,
  },
  rowValue: {
    fontSize: 17,
    color: colors.text.secondary,
  },
  rowValueLink: {
    color: colors.accent,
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
});
