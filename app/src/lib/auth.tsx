import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { API_URL } from './config';
import { googleSignIn, googleSignOut } from './google-auth';
import { ApiError, request } from './http';
import { deviceFields, getInstallId } from './install';

/** Android: login before reading. iPhone: login only to like, comment or send an entry. */
export const LOGIN_REQUIRED = Platform.OS === 'android';

export type AppUser = {
  id: number;
  name: string | null;
  email: string | null;
  phone: string | null;
  avatar_url: string | null;
  login_method: 'google' | 'phone' | 'email';
  has_location: boolean;
  city: string | null;
  state: string | null;
  country: string | null;
};

const TOKEN_KEY = 'gagan.auth.token';
const USER_KEY = 'auth:user:v1';

async function readToken(): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  return SecureStore.getItemAsync(TOKEN_KEY).catch(() => null);
}

async function writeToken(token: string | null): Promise<void> {
  if (Platform.OS === 'web') return;
  if (token) await SecureStore.setItemAsync(TOKEN_KEY, token);
  else await SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => {});
}

export type OtpSent = { phone?: string; email?: string; resend_seconds: number; ttl_minutes: number };

type Ctx = {
  ready: boolean;
  token: string | null;
  user: AppUser | null;
  sendOtp: (phone: string, country: string) => Promise<OtpSent>;
  verifyOtp: (phone: string, country: string, otp: string) => Promise<void>;
  sendEmailOtp: (email: string) => Promise<OtpSent>;
  /** contact: a foreign reader's own number, kept with the account */
  verifyEmailOtp: (email: string, otp: string, contact?: { phone: string; country: string }) => Promise<void>;
  signInWithGoogle: () => Promise<'ok' | 'cancelled'>;
  updateName: (name: string) => Promise<void>;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<void>;
};

const AuthContext = createContext<Ctx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AppUser | null>(null);

  const saveSession = useCallback(async (t: string | null, u: AppUser | null) => {
    await writeToken(t);
    if (u) await AsyncStorage.setItem(USER_KEY, JSON.stringify(u)).catch(() => {});
    else await AsyncStorage.removeItem(USER_KEY).catch(() => {});
    setToken(t);
    setUser(u);
  }, []);

  // Restore the saved session; the profile works offline from the saved copy.
  useEffect(() => {
    (async () => {
      const t = await readToken();
      const raw = t ? await AsyncStorage.getItem(USER_KEY).catch(() => null) : null;
      setToken(t);
      setUser(raw ? (JSON.parse(raw) as AppUser) : null);
      setReady(true);
    })();
  }, []);

  const refresh = useCallback(async () => {
    if (!token) return;
    try {
      const res = await request<{ user: AppUser }>(`${API_URL}/me`, { token });
      await AsyncStorage.setItem(USER_KEY, JSON.stringify(res.user)).catch(() => {});
      setUser(res.user);
    } catch (e) {
      // account deleted or token withdrawn on the server: log in again
      if (e instanceof ApiError && e.status === 401) await saveSession(null, null);
    }
  }, [token, saveSession]);

  // Fresh profile at start; a withdrawn session (account deleted elsewhere) logs out.
  useEffect(() => {
    if (!ready || !token) return;
    request<{ user: AppUser }>(`${API_URL}/me`, { token }).then(
      (res) => {
        AsyncStorage.setItem(USER_KEY, JSON.stringify(res.user)).catch(() => {});
        setUser(res.user);
      },
      (e: unknown) => {
        if (e instanceof ApiError && e.status === 401) saveSession(null, null);
      },
    );
  }, [ready, token, saveSession]);

  const sendOtp = useCallback(async (phone: string, country: string) => {
    return request<OtpSent & { ok: true }>(`${API_URL}/auth/otp/send`, { body: { phone, country } });
  }, []);

  const sendEmailOtp = useCallback(async (email: string) => {
    return request<OtpSent & { ok: true }>(`${API_URL}/auth/email/send`, { body: { email }, timeoutMs: 40000 });
  }, []);

  const verifyEmailOtp = useCallback(
    async (email: string, otp: string, contact?: { phone: string; country: string }) => {
      const res = await request<{ token: string; user: AppUser }>(`${API_URL}/auth/email/verify`, {
        body: { email, otp, ...contact, ...(await deviceFields()) },
      });
      await saveSession(res.token, res.user);
    },
    [saveSession],
  );

  const verifyOtp = useCallback(
    async (phone: string, country: string, otp: string) => {
      const res = await request<{ token: string; user: AppUser }>(`${API_URL}/auth/otp/verify`, {
        body: { phone, country, otp, ...(await deviceFields()) },
      });
      await saveSession(res.token, res.user);
    },
    [saveSession],
  );

  const signInWithGoogle = useCallback(async () => {
    const g = await googleSignIn();
    if (g.status === 'cancelled') return 'cancelled' as const;
    if (g.status === 'error') throw new ApiError(g.message, 0);
    const res = await request<{ token: string; user: AppUser }>(`${API_URL}/auth/google`, {
      body: { id_token: g.idToken, ...(await deviceFields()) },
    });
    await saveSession(res.token, res.user);
    return 'ok' as const;
  }, [saveSession]);

  const updateName = useCallback(
    async (name: string) => {
      const res = await request<{ user: AppUser }>(`${API_URL}/me`, { method: 'PATCH', body: { name }, token });
      await saveSession(token, res.user);
    },
    [token, saveSession],
  );

  const logout = useCallback(async () => {
    if (token) {
      await request(`${API_URL}/auth/logout`, { body: { install_id: await getInstallId() }, token }).catch(() => {});
    }
    await googleSignOut();
    await saveSession(null, null);
  }, [token, saveSession]);

  const deleteAccount = useCallback(async () => {
    await request(`${API_URL}/me`, { method: 'DELETE', token });
    await googleSignOut();
    await saveSession(null, null);
  }, [token, saveSession]);

  const value = useMemo<Ctx>(
    () => ({ ready, token, user, sendOtp, verifyOtp, sendEmailOtp, verifyEmailOtp, signInWithGoogle, updateName, refresh, logout, deleteAccount }),
    [ready, token, user, sendOtp, verifyOtp, sendEmailOtp, verifyEmailOtp, signInWithGoogle, updateName, refresh, logout, deleteAccount],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): Ctx {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
