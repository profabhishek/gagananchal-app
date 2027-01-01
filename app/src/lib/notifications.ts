import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { reportInstall } from './install';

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

function projectId(): string | undefined {
  return Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;
}

export type PushResult = 'enabled' | 'denied' | 'unavailable';

/**
 * Gets the Expo push token and registers this install with it. With `ask` the phone's permission
 * dialog is shown if it was never decided; without it nothing is ever shown.
 * Also reports the install when notifications can't be used, so every start is counted once.
 */
export async function enablePush(locale: string, token: string | null, ask: boolean): Promise<PushResult> {
  if (Platform.OS === 'web') return 'unavailable';
  if (!Device.isDevice || !projectId()) {
    await reportInstall({ locale, token }).catch(() => {});
    return 'unavailable';
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: locale === 'en' ? 'New issues and invitations' : 'नए अंक और आमंत्रण',
      importance: AndroidImportance.HIGH,
    });
  }

  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted' && ask) {
    ({ status } = await Notifications.requestPermissionsAsync());
  }
  if (status !== 'granted') {
    await reportInstall({ locale, token, pushToken: '' }).catch(() => {});
    return 'denied';
  }

  try {
    const pushToken = (await Notifications.getExpoPushTokenAsync({ projectId: projectId() })).data;
    await reportInstall({ locale, token, pushToken });
    return 'enabled';
  } catch {
    // No internet or push not set up yet: count the start anyway, try the token again next time.
    await reportInstall({ locale, token }).catch(() => {});
    return 'unavailable';
  }
}

/** Whether the phone lets the app show notifications. Never asks. */
export async function pushAllowed(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  return (await Notifications.getPermissionsAsync()).status === 'granted';
}

/** Notifications switched off in the app: the server stops sending to this install. */
export async function disablePush(locale: string, token: string | null): Promise<void> {
  await reportInstall({ locale, token, pushToken: '' }).catch(() => {});
}

/** Issue id carried by a tapped notification, if any. */
export function issueIdFrom(response: Notifications.NotificationResponse | null | undefined): number | null {
  const id = response?.notification.request.content.data?.issueId;
  const n = typeof id === 'number' ? id : Number(id);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** True for "entries are open" notifications, which open the Submit tab. */
export function isEntriesNotification(response: Notifications.NotificationResponse | null | undefined): boolean {
  return response?.notification.request.content.data?.screen === 'submit';
}
