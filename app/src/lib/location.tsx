import * as Location from 'expo-location';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, Linking, Platform } from 'react-native';

import { useAuth } from './auth';
import { API_URL, ASK_LOCATION } from './config';
import { request } from './http';

/** Location is required on Android only, and only while ASK_LOCATION is on. iPhone readers are never asked (the server notes the city from the connection). */
export const LOCATION_REQUIRED = ASK_LOCATION && Platform.OS === 'android';

/**
 * checking      – not known yet
 * ask           – never asked, or refused once (can be asked again)
 * blocked       – refused with "don't ask again": only phone Settings can allow it
 * services_off  – allowed, but the phone's location (GPS) is switched off
 * granted       – allowed and switched on
 */
export type LocationStatus = 'checking' | 'ask' | 'blocked' | 'services_off' | 'granted';

type Ctx = {
  status: LocationStatus;
  request: () => Promise<void>;
  openSettings: () => void;
  turnOnServices: () => Promise<void>;
};

const LocationContext = createContext<Ctx | null>(null);

async function currentStatus(): Promise<LocationStatus> {
  const perm = await Location.getForegroundPermissionsAsync();
  if (!perm.granted) return perm.canAskAgain ? 'ask' : 'blocked';
  return (await Location.hasServicesEnabledAsync()) ? 'granted' : 'services_off';
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([p, new Promise<null>((resolve) => setTimeout(() => resolve(null), ms))]);
}

/** Reads the position once and sends it, with the place name the phone works out, to the reader's account. */
async function sendPosition(token: string): Promise<boolean> {
  const pos =
    (await withTimeout(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), 20000).catch(() => null)) ??
    (await Location.getLastKnownPositionAsync({ maxAge: 6 * 3600 * 1000 }).catch(() => null));
  if (!pos) return false;
  const { latitude, longitude, accuracy } = pos.coords;
  const place = (await withTimeout(Location.reverseGeocodeAsync({ latitude, longitude }), 10000).catch(() => null))?.[0];
  await request(`${API_URL}/me/location`, {
    token,
    body: {
      latitude,
      longitude,
      accuracy: accuracy ?? undefined,
      city: place?.city || place?.subregion || place?.district || undefined,
      state: place?.region || undefined,
      country: place?.country || undefined,
      country_code: place?.isoCountryCode && /^[A-Za-z]{2}$/.test(place.isoCountryCode) ? place.isoCountryCode : undefined,
    },
  });
  return true;
}

export function LocationProvider({ children }: { children: ReactNode }) {
  const { token, refresh } = useAuth();
  const [status, setStatus] = useState<LocationStatus>(LOCATION_REQUIRED ? 'checking' : 'granted');
  const sentFor = useRef<string | null>(null);

  const check = useCallback(() => {
    if (!LOCATION_REQUIRED) return;
    currentStatus().then(setStatus, () => setStatus('ask'));
  }, []);

  // Check at start and whenever the reader comes back to the app (e.g. from phone Settings).
  useEffect(() => {
    check();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    return () => sub.remove();
  }, [check]);

  // Once per app start (per account): send where the reader is.
  useEffect(() => {
    if (!LOCATION_REQUIRED || status !== 'granted' || !token || sentFor.current === token) return;
    sentFor.current = token;
    sendPosition(token).then(
      (ok) => {
        if (ok) refresh();
      },
      () => {
        sentFor.current = null; // no internet: tried again on the next app start
      },
    );
  }, [status, token, refresh]);

  const requestPermission = useCallback(async () => {
    const res = await Location.requestForegroundPermissionsAsync();
    if (!res.granted) {
      setStatus(res.canAskAgain ? 'ask' : 'blocked');
      return;
    }
    setStatus((await Location.hasServicesEnabledAsync()) ? 'granted' : 'services_off');
  }, []);

  const openSettings = useCallback(() => {
    Linking.openSettings().catch(() => {});
  }, []);

  const turnOnServices = useCallback(async () => {
    // Android shows its own "Turn on location" dialog
    await Location.enableNetworkProviderAsync().catch(() => {});
    check();
  }, [check]);

  const value = useMemo<Ctx>(() => ({ status, request: requestPermission, openSettings, turnOnServices }), [status, requestPermission, openSettings, turnOnServices]);

  return <LocationContext.Provider value={value}>{children}</LocationContext.Provider>;
}

export function useLocationGate(): Ctx {
  const ctx = useContext(LocationContext);
  if (!ctx) throw new Error('useLocationGate must be used inside LocationProvider');
  return ctx;
}
