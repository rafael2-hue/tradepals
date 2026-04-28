import React, { useEffect, useState, useMemo } from 'react';
import { ActivityIndicator, View, StyleSheet } from 'react-native';
import { useColors } from '../hooks/useColors';
import { useAuth } from '../contexts/AuthContext';
import { getSubscriptionStatus, SubscriptionStatus } from '../lib/subscription';
import PaywallScreen from './PaywallScreen';

export default function SubscriptionScreen({ navigation }: { navigation: any }) {
  const colors = useColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { user } = useAuth();
  const [status, setStatus] = useState<SubscriptionStatus | null>(null);

  useEffect(() => {
    if (!user?.id) return;
    getSubscriptionStatus(user.id).then(setStatus);
  }, [user?.id]);

  if (!status) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  return (
    <PaywallScreen
      status={status}
      onDismiss={() => navigation.goBack()}
      onUpgraded={() => navigation.goBack()}
    />
  );
}

const makeStyles = (colors: ReturnType<typeof useColors>) => StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg.screen,
  },
});
