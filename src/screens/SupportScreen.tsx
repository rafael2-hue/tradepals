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
import { colors } from '../constants/colors';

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
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <Text style={styles.pageTitle}>Support</Text>
        {/* Contact */}
        <Text style={styles.sectionHeader}>CONTACT</Text>
        <View style={styles.group}>
          <Row
            label="Phone"
            value="0121 234 5678"
            onPress={() => Linking.openURL('tel:01211234567')}
          />
          <View style={styles.separator} />
          <Row
            label="Email"
            value="info@abc.co.uk"
            onPress={() => Linking.openURL('mailto:info@abcelectrical.co.uk')}
          />
        </View>

        {/* Hours */}
        <Text style={styles.sectionHeader}>OPENING HOURS</Text>
        <View style={styles.group}>
          <Row label="Mon - Fri" value="8am - 6pm" />
          <View style={styles.separator} />
          <Row label="Saturday" value="9am - 1pm" />
          <View style={styles.separator} />
          <Row label="Sunday" value="Closed" />
        </View>
        <Text style={styles.footnote}>
          For emergencies, call and leave a message anytime.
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
