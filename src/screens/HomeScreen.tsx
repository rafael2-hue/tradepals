import React, { useState, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MenuView } from '@react-native-menu/menu';
import { Camera } from 'expo-camera';
import { Audio } from 'expo-av';
import { useFocusEffect } from '@react-navigation/native';
import { useColors } from '../hooks/useColors';
import { typography } from '../constants/typography';
import { spacing, layout } from '../constants/spacing';
import { radii } from '../constants/radii';
import { shadows } from '../constants/shadows';
import { ScreenContainer, ProfileAvatarButton, ListRow, EmptyState } from '../components/ui';
import { useAuth } from '../contexts/AuthContext';
import { loadJobs, saveJob } from '../lib/storage';
import { Job } from '../types/job';
import type { Quote } from '../types/quote';
import { formatGBP, generateUUID } from '../lib/utils';
import { useScrollToHideTabBar } from '../hooks/useScrollToHideTabBar';

const greetingFor = (hour: number) => {
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
};

export default function HomeScreen({ navigation }: { navigation: any }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { user, electrician } = useAuth();
  const hideOnScroll = useScrollToHideTabBar();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const fetchJobs = useCallback(async () => {
    if (!user?.id) return;
    const loaded = await loadJobs(user.id);
    setJobs(loaded);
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

  const stats = useMemo(() => {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayMs = todayStart.getTime();
    const moneyInToday = jobs
      .filter((j) => j.paymentStatus === 'paid' && (j.invoicePaidAt ?? 0) >= todayMs)
      .reduce((sum, j) => sum + (j.amountPaid ?? j.invoiceAmount ?? 0), 0);
    const pendingInvoices = jobs.filter(
      (j) => j.invoiceStatus === 'sent' && j.paymentStatus !== 'paid',
    ).length;
    return { moneyInToday, pendingInvoices };
  }, [jobs]);

  const recentLeads = useMemo(
    () =>
      [...jobs]
        .filter((j) => j.paymentStatus !== 'paid')
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 3),
    [jobs],
  );

  const greeting = greetingFor(new Date().getHours());
  const firstName = (electrician?.contact_name ?? '').split(' ')[0];

  const requestCameraAndMic = async (): Promise<boolean> => {
    const cam = await Camera.requestCameraPermissionsAsync();
    if (!cam.granted) {
      Alert.alert(
        'Camera Required',
        'TradePals needs camera access so the AI can see the work.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open Settings', onPress: () => Linking.openSettings() },
        ],
      );
      return false;
    }
    const mic = await Audio.requestPermissionsAsync();
    if (!mic.granted) {
      Alert.alert(
        'Microphone Required',
        'TradePals needs microphone access for the AI session.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open Settings', onPress: () => Linking.openSettings() },
        ],
      );
      return false;
    }
    return true;
  };

  const handleLiveSession = async () => {
    const ok = await requestCameraAndMic();
    if (ok) navigation.navigate('LiveSession');
  };

  const handleNewInvoice = async () => {
    if (!user?.id) {
      Alert.alert('Sign in required', 'Sign in to create an invoice.');
      return;
    }
    const blankQuote: Quote = {
      customer_name: '',
      job_summary: '',
      line_items: [],
      total_estimate_low: 0,
      total_estimate_high: 0,
      notes: '',
      urgency: '',
      timestamp: new Date().toISOString(),
    };
    const job: Job = {
      id: generateUUID(),
      conversation: [],
      quote: blankQuote,
      equipment: [],
      paymentStatus: 'unpaid',
      createdAt: Date.now(),
      source: 'manual',
      quoteStage: 'final',
      invoiceStatus: 'none',
    };
    const ok = await saveJob(job, user.id);
    if (!ok) {
      Alert.alert('Could not start invoice', 'Please try again.');
      return;
    }
    navigation.navigate('Jobs', { screen: 'OfficialQuote', params: { job } });
  };

  const handleNewCertificate = (type: 'eicr' | 'eic' | 'meiwc') => {
    navigation.navigate('Certs', {
      screen: 'EICRSectionHub',
      params: { certificateType: type },
    });
  };

  const formatDate = (ts: number) =>
    new Date(ts).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
    });

  return (
    <ScreenContainer scroll={false} padded={false} edges={['top']}>
      <View style={styles.fixedHeader}>
        <View style={styles.headerRow}>
          <ProfileAvatarButton />
        </View>
        <Text style={styles.greeting}>{firstName ? `${greeting}, ${firstName}` : greeting}</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.text.tertiary}
          />
        }
        {...hideOnScroll}
      >
        <View style={styles.tilesRow}>
          <View style={[styles.tile, styles.tileLeft]}>
            <Text style={styles.tileLabel}>MONEY IN TODAY</Text>
            <Text style={[styles.tileValue, styles.tileValueMoney]}>
              {formatGBP(stats.moneyInToday)}
            </Text>
          </View>
          <View style={[styles.tile, styles.tileRight]}>
            <Text style={styles.tileLabel}>AWAITING PAYMENT</Text>
            <Text style={styles.tileValue}>{stats.pendingInvoices}</Text>
          </View>
        </View>

        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionLabel}>RECENT LEADS</Text>
          {jobs.length > 0 && (
            <TouchableOpacity
              onPress={() => navigation.navigate('Jobs', { screen: 'JobsList' })}
              activeOpacity={0.7}
            >
              <Text style={styles.seeAll}>See all</Text>
            </TouchableOpacity>
          )}
        </View>

        {recentLeads.length === 0 ? (
          <View style={styles.emptyWrap}>
            <EmptyState
              icon="briefcase-outline"
              title="No leads yet"
              message="New customer leads land here. Start a Live Session or send out an invoice to get going."
            />
          </View>
        ) : (
          <View style={styles.leadsCard}>
            {recentLeads.map((job, index) => (
              <ListRow
                key={job.id}
                title={job.quote.customer_name || 'No name'}
                subtitle={job.quote.customer_address || 'No address'}
                rightLabel={formatGBP(
                  job.officialQuote?.total_estimate_high ?? job.quote.total_estimate_high ?? 0,
                )}
                rightSublabel={formatDate(job.createdAt)}
                onPress={() =>
                  navigation.navigate('Jobs', { screen: 'JobDetail', params: { job } })
                }
                separator={index < recentLeads.length - 1}
              />
            ))}
          </View>
        )}

        <Text style={styles.sectionLabel}>QUICK ACTIONS</Text>

        <TouchableOpacity
          style={styles.actionCard}
          onPress={handleNewInvoice}
          activeOpacity={0.85}
        >
          <View style={styles.actionIcon}>
            <Ionicons name="receipt" size={22} color={colors.text.primary} />
          </View>
          <View style={styles.actionText}>
            <Text style={styles.actionTitle}>New Invoice</Text>
            <Text style={styles.actionDesc}>Bill a customer for completed work</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.text.tertiary} />
        </TouchableOpacity>

        <MenuView
          title="New Certificate"
          onPressAction={({ nativeEvent }) =>
            handleNewCertificate(nativeEvent.event as 'eicr' | 'eic' | 'meiwc')
          }
          shouldOpenOnLongPress={false}
          actions={[
            { id: 'eicr', title: 'EICR' },
            { id: 'eic', title: 'EIC' },
            { id: 'meiwc', title: 'MEIWC' },
          ]}
        >
          <TouchableOpacity style={styles.actionCard} activeOpacity={0.85}>
            <View style={styles.actionIcon}>
              <Ionicons name="document-text" size={22} color={colors.text.primary} />
            </View>
            <View style={styles.actionText}>
              <Text style={styles.actionTitle}>New Certificate</Text>
              <Text style={styles.actionDesc}>Start an EICR, EIC, or MEIWC</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.text.tertiary} />
          </TouchableOpacity>
        </MenuView>

        <TouchableOpacity
          style={styles.actionCard}
          onPress={handleLiveSession}
          activeOpacity={0.85}
        >
          <View style={styles.actionIcon}>
            <Ionicons name="videocam" size={22} color={colors.text.primary} />
          </View>
          <View style={styles.actionText}>
            <Text style={styles.actionTitle}>Live AI Session</Text>
            <Text style={styles.actionDesc}>Point your camera at the work for an instant breakdown</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.text.tertiary} />
        </TouchableOpacity>
      </ScrollView>
    </ScreenContainer>
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) =>
  StyleSheet.create({
    fixedHeader: {
      paddingHorizontal: layout.screenPadding,
      paddingTop: spacing.md,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: spacing.lg,
    },
    greeting: {
      ...typography.h1,
      color: colors.text.primary,
      marginBottom: spacing.lg,
    },
    scrollContent: {
      paddingHorizontal: layout.screenPadding,
      paddingBottom: layout.tabBarHeight + spacing.xxxl,
    },
    tilesRow: {
      flexDirection: 'row',
      gap: spacing.md,
      marginBottom: spacing.xl,
    },
    tile: {
      flex: 1,
      backgroundColor: colors.bg.card,
      borderWidth: 1,
      borderColor: colors.border.light,
      borderRadius: radii.lg,
      padding: spacing.lg,
      ...shadows.sm,
    },
    tileLeft: {},
    tileRight: {},
    tileLabel: {
      ...typography.overline,
      color: colors.text.tertiary,
      marginBottom: spacing.sm,
    },
    tileValue: {
      ...typography.h2,
      color: colors.text.primary,
    },
    tileValueMoney: {
      color: colors.statusText.success,
    },
    sectionHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: spacing.sm,
    },
    sectionLabel: {
      ...typography.overline,
      color: colors.text.tertiary,
      marginBottom: spacing.sm,
      marginTop: spacing.md,
    },
    seeAll: {
      ...typography.caption,
      color: colors.payment,
      marginTop: spacing.md,
    },
    leadsCard: {
      backgroundColor: colors.bg.card,
      borderWidth: 1,
      borderColor: colors.border.light,
      borderRadius: radii.lg,
      ...shadows.sm,
      marginBottom: spacing.lg,
      overflow: 'hidden',
    },
    emptyWrap: {
      paddingVertical: spacing.lg,
    },
    actionCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.bg.card,
      borderWidth: 1,
      borderColor: colors.border.light,
      borderRadius: radii.lg,
      padding: spacing.lg,
      ...shadows.sm,
      marginBottom: spacing.md,
    },
    actionIcon: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.bg.screen,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: spacing.md,
    },
    actionText: {
      flex: 1,
    },
    actionTitle: {
      ...typography.h3,
      color: colors.text.primary,
    },
    actionDesc: {
      ...typography.caption,
      color: colors.text.tertiary,
      marginTop: 2,
    },
  });
