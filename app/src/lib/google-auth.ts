import { Platform } from 'react-native';

import { GOOGLE_WEB_CLIENT_ID } from './config';

/** Google sign-in on Android. Loaded lazily, so Expo Go (which lacks the native module) still starts. */
type Mod = typeof import('@react-native-google-signin/google-signin');

let mod: Mod | null | undefined;
function lib(): Mod | null {
  if (Platform.OS !== 'android' || !GOOGLE_WEB_CLIENT_ID) return null;
  if (mod === undefined) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      mod = require('@react-native-google-signin/google-signin') as Mod;
      mod.GoogleSignin.configure({ webClientId: GOOGLE_WEB_CLIENT_ID, offlineAccess: false });
    } catch {
      mod = null;
    }
  }
  return mod;
}

/** Google button is shown only when a client ID is set and the native module is in this build. */
export function googleAvailable(): boolean {
  // Android only: on iPhone, Apple would then also require "Sign in with Apple"
  return Platform.OS === 'android' && !!GOOGLE_WEB_CLIENT_ID && !!lib();
}

export type GoogleResult = { status: 'ok'; idToken: string } | { status: 'cancelled' } | { status: 'error'; message: string };

export async function googleSignIn(): Promise<GoogleResult> {
  const m = lib();
  if (!m || !GOOGLE_WEB_CLIENT_ID) return { status: 'error', message: 'Google sign-in is not set up in this build.' };
  try {
    await m.GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    // always offer the account chooser, so a reader can switch accounts
    await m.GoogleSignin.signOut().catch(() => null);
    const res = await m.GoogleSignin.signIn();
    if (!m.isSuccessResponse(res)) return { status: 'cancelled' };
    const idToken = res.data.idToken;
    if (!idToken) return { status: 'error', message: 'Google did not return a sign-in token. Check the Web client ID.' };
    return { status: 'ok', idToken };
  } catch (e) {
    if (m.isErrorWithCode(e) && (e.code === m.statusCodes.SIGN_IN_CANCELLED || e.code === m.statusCodes.IN_PROGRESS)) {
      return { status: 'cancelled' };
    }
    return { status: 'error', message: e instanceof Error ? e.message : String(e) };
  }
}

export async function googleSignOut(): Promise<void> {
  await lib()?.GoogleSignin.signOut().catch(() => null);
}
