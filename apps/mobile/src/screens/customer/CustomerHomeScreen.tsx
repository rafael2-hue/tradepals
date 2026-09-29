import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Alert,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { useColors } from '../../hooks/useColors';
import { typography } from '../../constants/typography';
import { spacing, layout } from '../../constants/spacing';
import { radii } from '../../constants/radii';
import { shadows } from '../../constants/shadows';
import { ScreenContainer, EmptyState, Button } from '../../components/ui';
import { useAuth } from '../../contexts/AuthContext';
import { useGuest } from '../../contexts/GuestContext';
import { supabase } from '../../lib/supabase';

type CustomerJob = {
  id: string;
  quote: any;
  official_quote: any;
  payment_status: string;
  invoice_amount: number | null;
  invoice_status: string | null;
  created_at: string;
  electrician_id: string;
  electrician_name?: string;
};

export default function CustomerHomeScreen({ navigation }: { navigation: any }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { user, signOut } = useAuth();
  const { loadElectricianBySlug } = useGuest();
  const [jobs, setJobs] = useState<CustomerJob[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [referralCode, setReferralCode] = useState('');
  const [lookingUp, setLookingUp] = useState(false);

  const handleGetQuote = async () => {
    const code = referralCode.trim().toLowerCase();
    if (!code) {
      Alert.alert('Enter a code', 'Ask your electrician for their TradePals referral code.');
      return;
    }
    setLookingUp(true);
    const found = await loadElectricianBySlug(code);
    setLookingUp(false);
    if (found) {
      navigation.navigate('CustomerQuoteChoice');
    } else {
      Alert.alert('Not Found', `No electrician found with code "${code}". Check the code and try again.`);
    }
  };

  const fetchJobs = useCallback(async () => {
    if (!user?.id) return;
    const { data } = await supabase
      .from('jobs')
      .select('id, quote, official_quote, payment_status, invoice_amount, invoice_status, created_at, electrician_id')
      .eq('customer_id', user.id)
      .order('created_at', { ascending: false });

    if (data) {
      // Fetch electrician names
      const elecIds = [...new Set(data.map((j: any) => j.electrician_id).filter(Boolean))];
      let elecMap: Record<string, string> = {};
      if (elecIds.length > 0) {
        const { data: elecs } = await supabase
          .from('electricians')
          .select('id, business_name')
          .in('id', elecIds);
        if (elecs) {
          elecMap = Object.fromEntries(elecs.map((e: any) => [e.id, e.business_name]));
        }
      }
      setJobs(data.map((j: any) => ({ ...j, electrician_name: elecMap[j.electrician_id] || 'Electrician' })));
    }
  }, [user?.id]);

  useFocusEffect(
    useCallback(() => {
      fetchJobs();
    }, [fetchJobs]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchJobs();
    setRefreshing(false);
  };

  const getStatusLabel = (job: CustomerJob) => {
    if (job.invoice_status === 'paid') return 'Paid';
    if (job.invoice_status === 'sent') return 'Invoice Sent';
    if (job.official_quote) return 'Quoted';
    return 'Estimate';
  };

  const getStatusColor = (job: CustomerJob) => {
    if (job.invoice_status === 'paid') return colors.status.success;
    if (job.invoice_status === 'sent') return colors.payment;
    return colors.text.secondary;
  };

  const renderJob = ({ item }: { item: CustomerJob }) => {
    const title = item.quote?.job_type || item.official_quote?.job_type || 'Electrical Work';
    const amount = item.invoice_amount || item.official_quote?.total || item.quote?.total_low;
    const date = new Date(item.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

    return (
      <TouchableOpacity
        style={styles.jobCard}
        onPress={() => navigation.navigate('CustomerJobDetail', { job: item })}
        activeOpacity={0.7}
       accessibilityRole="button">
        <View style={styles.jobCardLeft}>
          <Text style={styles.jobTitle} numberOfLines={1}>{title}</Text>
          <Text style={styles.jobElectrician}>{item.electrician_name}</Text>
          <Text style={styles.jobDate}>{date}</Text>
        </View>
        <View style={styles.jobCardRight}>
          <Text style={[styles.jobStatus, { color: getStatusColor(item) }]}>{getStatusLabel(item)}</Text>
          {amount != null && <Text style={styles.jobAmount}>£{Number(amount).toFixed(0)}</Text>}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <ScreenContainer scroll={false} padded={false} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Hi {user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'there'}</Text>
          <Text style={styles.headerSub}>Your quotes & invoices</Text>
        </View>
        <TouchableOpacity
          style={styles.profileButton}
          onPress={() => Alert.alert('Account', user?.email || '', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Sign Out', style: 'destructive', onPress: () => signOut() },
          ])}
          activeOpacity={0.7}
         accessibilityRole="button">
          <Ionicons name="person-outline" size={20} color={colors.text.primary} />
        </TouchableOpacity>
      </View>

      {/* "Get a Quote" card lives outside the FlatList so the TextInput
          doesn't lose focus every time the user types a character (classic
          ListHeaderComponent re-render bug). */}
      <View style={styles.quoteCard}>
        <Text style={styles.quoteCardTitle}>Get a Quote</Text>
        <Text style={styles.quoteCardSub}>Enter your electrician's code to get started</Text>
        <View style={styles.codeRow}>
          <TextInput
            style={styles.codeInput}
            placeholder="Electrician code"
            placeholderTextColor={colors.text.tertiary}
            value={referralCode}
            onChangeText={setReferralCode}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="go"
            onSubmitEditing={handleGetQuote}
          />
          <TouchableOpacity
            style={styles.codeButton}
            onPress={handleGetQuote}
            activeOpacity={0.7}
            disabled={lookingUp}
           accessibilityRole="button">
            <Text style={styles.codeButtonText}>{lookingUp ? '...' : 'Go'}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <FlatList
        data={jobs}
        keyExtractor={(item) => item.id}
        renderItem={renderJob}
        contentContainerStyle={jobs.length === 0 ? styles.emptyContent : styles.listContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListEmptyComponent={
          <EmptyState
            icon="document-text-outline"
            title="No quotes yet"
            message="Enter your electrician's code above to get your first quote"
          />
        }
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />
        }
      />
    </ScreenContainer>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  greeting: {
    ...typography.h2,
    color: colors.text.primary,
  },
  headerSub: {
    ...typography.bodySm,
    color: colors.text.secondary,
    marginTop: spacing.xs,
  },
  profileButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.bg.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.light,
    ...shadows.button,
  },
  listContent: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.xxxl,
  },
  emptyContent: {
    flex: 1,
    paddingHorizontal: layout.screenPadding,
  },
  quoteCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.xl,
    padding: layout.cardPadding,
    marginBottom: spacing.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.light,
    ...shadows.sm,
  },
  quoteCardTitle: {
    ...typography.h3,
    color: colors.text.primary,
    marginBottom: spacing.xs,
  },
  quoteCardSub: {
    ...typography.bodySm,
    color: colors.text.secondary,
    marginBottom: spacing.lg,
  },
  codeRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  codeInput: {
    flex: 1,
    backgroundColor: colors.bg.input,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    ...typography.body,
    color: colors.text.primary,
  },
  codeButton: {
    backgroundColor: colors.payment,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.xl,
    justifyContent: 'center',
    alignItems: 'center',
  },
  codeButtonText: {
    ...typography.button,
    color: colors.white,
  },
  jobCard: {
    backgroundColor: colors.bg.card,
    borderRadius: radii.lg,
    padding: layout.cardPadding,
    marginBottom: spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.light,
    ...shadows.sm,
  },
  jobCardLeft: {
    flex: 1,
    marginRight: spacing.md,
  },
  jobTitle: {
    ...typography.label,
    color: colors.text.primary,
  },
  jobElectrician: {
    ...typography.bodySm,
    color: colors.text.secondary,
    marginTop: spacing.xs,
  },
  jobDate: {
    ...typography.caption,
    color: colors.text.tertiary,
    marginTop: spacing.xs,
  },
  jobCardRight: {
    alignItems: 'flex-end',
  },
  jobStatus: {
    ...typography.captionBold,
  },
  jobAmount: {
    ...typography.label,
    color: colors.text.primary,
    marginTop: spacing.xs,
  },
});
