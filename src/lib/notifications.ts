import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { supabase } from './supabase';

/**
 * Register for push notifications and save the token to Supabase.
 * Call this after the electrician is authenticated.
 */
export async function registerPushToken(electricianId: string): Promise<string | null> {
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
    projectId: process.env.EXPO_PUBLIC_PROJECT_ID,
  });
  const token = tokenData.data;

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
 * Remove push token when electrician signs out.
 */
export async function removePushToken(electricianId: string): Promise<void> {
  try {
    const tokenData = await Notifications.getExpoPushTokenAsync({
      projectId: process.env.EXPO_PUBLIC_PROJECT_ID,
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
  onNotificationReceived?: (notification: Notifications.Notification) => void,
  onNotificationResponse?: (response: Notifications.NotificationResponse) => void,
): () => void {
  const receivedSub = Notifications.addNotificationReceivedListener((notification) => {
    onNotificationReceived?.(notification);
  });

  const responseSub = Notifications.addNotificationResponseReceivedListener((response) => {
    onNotificationResponse?.(response);
  });

  return () => {
    receivedSub.remove();
    responseSub.remove();
  };
}
