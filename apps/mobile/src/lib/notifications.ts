import { Platform } from 'react-native';
import { supabase } from './supabase';

// Lazy-load native modules to avoid crashing in Expo Go
let Notifications: any = null;
let Device: any = null;
try {
  Notifications = require('expo-notifications');
} catch {
  console.log('[Notifications] expo-notifications not available (Expo Go)');
}
try {
  Device = require('expo-device');
} catch {
  console.log('[Notifications] expo-device not available (Expo Go)');
}

/**
 * Register for push notifications and save the token to Supabase.
 * Call this after the electrician is authenticated.
 */
export async function registerPushToken(electricianId: string): Promise<string | null> {
  if (!Notifications || !Device) {
    console.log('[Notifications] Native modules not available — skipping push registration');
    return null;
  }

  if (!Device.isDevice) {
    console.log('[Notifications] Push notifications only work on physical devices');
    return null;
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    console.log('[Notifications] Permission not granted');
    return null;
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('quotes', {
      name: 'Quotes',
      importance: Notifications.AndroidImportance.HIGH,
      sound: 'default',
    });
  }

  const tokenData = await Notifications.getExpoPushTokenAsync({
    projectId: 'a89d827c-a3a4-43ab-ae27-9617557a008b',
  });
  const token = tokenData.data;

  // Verify electrician row exists before upserting (FK constraint)
  const { data: elec } = await supabase
    .from('electricians')
    .select('id')
    .eq('id', electricianId)
    .single();

  if (!elec) {
    console.log('[Notifications] Electrician row not found — skipping push token save');
    return token;
  }

  // Upsert to push_tokens table
  const { error } = await supabase.from('push_tokens').upsert(
    {
      electrician_id: electricianId,
      expo_push_token: token,
      platform: Platform.OS,
    },
    { onConflict: 'electrician_id,expo_push_token' },
  );

  if (error) {
    console.error('[Notifications] Failed to save push token:', error.message);
  } else {
    console.log('[Notifications] Push token saved:', token.slice(0, 20) + '...');
  }

  return token;
}

/**
 * Get the current device's Expo push token (without saving to DB).
 * Used for guest/customer flows to attach to jobs.
 */
export async function getDevicePushToken(): Promise<string | null> {
  if (!Notifications || !Device) return null;
  if (!Device.isDevice) return null;

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') return null;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('quotes', {
      name: 'Quotes',
      importance: Notifications.AndroidImportance.HIGH,
      sound: 'default',
    });
  }

  const tokenData = await Notifications.getExpoPushTokenAsync({
    projectId: 'a89d827c-a3a4-43ab-ae27-9617557a008b',
  });

  return tokenData.data;
}

/**
 * Send a push notification directly to a specific Expo push token.
 * Used for customer notifications (invoice sent, job updates).
 */
export async function sendPushToToken(
  token: string,
  title: string,
  body: string,
  data?: Record<string, string>,
): Promise<void> {
  try {
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: token,
        title,
        body,
        data,
        sound: 'default',
      }),
    });
  } catch (err) {
    console.warn('[Notifications] Failed to send push to token:', err);
  }
}

/**
 * Remove push token when electrician signs out.
 */
export async function removePushToken(electricianId: string): Promise<void> {
  if (!Notifications) return;
  try {
    const tokenData = await Notifications.getExpoPushTokenAsync({
      projectId: 'a89d827c-a3a4-43ab-ae27-9617557a008b',
    });
    await supabase
      .from('push_tokens')
      .delete()
      .eq('electrician_id', electricianId)
      .eq('expo_push_token', tokenData.data);
  } catch {
    // Token removal is best-effort
  }
}

/**
 * Send a push notification to an electrician via the Edge Function.
 * Best-effort — does not throw on failure.
 */
export async function sendPushNotification(
  electricianId: string,
  title: string,
  body: string,
  data?: Record<string, string>,
): Promise<void> {
  try {
    await supabase.functions.invoke('send-push-notification', {
      body: { electrician_id: electricianId, title, body, data },
    });
  } catch (err) {
    console.warn('[Notifications] Failed to send push:', err);
  }
}

/**
 * Set up a listener for incoming notifications.
 * Returns a cleanup function.
 */
export function setupNotificationListeners(
  onNotificationReceived?: (notification: any) => void,
  onNotificationResponse?: (response: any) => void,
): () => void {
  if (!Notifications) return () => {};

  const receivedSub = Notifications.addNotificationReceivedListener((notification: any) => {
    onNotificationReceived?.(notification);
  });

  const responseSub = Notifications.addNotificationResponseReceivedListener((response: any) => {
    onNotificationResponse?.(response);
  });

  return () => {
    receivedSub.remove();
    responseSub.remove();
  };
}
