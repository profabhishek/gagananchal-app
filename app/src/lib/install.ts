import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';

import { APP_VERSION, API_URL } from './config';
import { request } from './http';

const INSTALL_KEY = 'install:id:v1';
let cached: string | null = null;

/** A random ID made once per install (not linked to the phone's hardware). */
export async function getInstallId(): Promise<string> {
  if (cached) return cached;
  let id = await AsyncStorage.getItem(INSTALL_KEY).catch(() => null);
  if (!id || !/^[A-Za-z0-9-]{16,64}$/.test(id)) {
    id = Crypto.randomUUID();
    await AsyncStorage.setItem(INSTALL_KEY, id).catch(() => {});
  }
  cached = id;
  return id;
}

/** Fields sent with login so the server links this install to the account. */
export async function deviceFields(): Promise<{ install_id: string; platform: string; app_version: string }> {
  return { install_id: await getInstallId(), platform: Platform.OS, app_version: APP_VERSION };
}

/**
 * Tells the server this install is in use (Android and iPhone). pushToken: a token to register,
 * '' to say notifications are off, undefined to leave it as it is.
 */
export async function reportInstall(opts: { locale: string; token?: string | null; pushToken?: string }): Promise<void> {
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') return;
  const body: Record<string, string> = { ...(await deviceFields()), locale: opts.locale };
  if (opts.pushToken !== undefined) body.push_token = opts.pushToken;
  await request(`${API_URL}/installs`, { body, token: opts.token });
}
