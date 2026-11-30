import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { registerDevice, unregisterDevice } from './api';
import { readJson, writeJson } from './storage';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

const TOKEN_KEY = 'push:token:v1';

function projectId(): string | undefined {
  return Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;
}

export type PushResult = 'enabled' | 'denied' | 'unavailable';

/**
 * Asks permission (once), gets the Expo push token and registers it with the backend.
 * Safe to call on every app start: it does nothing visible if permission was already decided.
 */
export async function enablePush(locale: string): Promise<PushResult> {
  if (Platform.OS === 'web' || !Device.isDevice || !projectId()) return 'unavailable';

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'New issues',
      importance: AndroidImportance.DEFAULT,
    });
  }

  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') {
    ({ status } = await Notifications.requestPermissionsAsync());
  }
  if (status !== 'granted') return 'denied';

  try {
    const token = (await Notifications.getExpoPushTokenAsync({ projectId: projectId() })).data;
    await registerDevice(token, Platform.OS, locale);
    await writeJson(TOKEN_KEY, token);
    return 'enabled';
  } catch {
    // No internet or push not configured yet: try again on the next start.
    return 'unavailable';
  }
}

export async function disablePush(): Promise<void> {
  const token = await readJson<string | null>(TOKEN_KEY, null);
  if (token) {
    await unregisterDevice(token).catch(() => {});
    await writeJson(TOKEN_KEY, null);
  }
}

/** Issue id carried by a tapped notification, if any. */
export function issueIdFrom(response: Notifications.NotificationResponse | null | undefined): number | null {
  const id = response?.notification.request.content.data?.issueId;
  const n = typeof id === 'number' ? id : Number(id);
  return Number.isFinite(n) && n > 0 ? n : null;
}
