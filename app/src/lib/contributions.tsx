import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { API_URL } from './config';
import type { PickedFile } from './form-api';
import { request } from './http';

/** Articles and poems: which bi-monthly periods are open, and sending an entry. */

export type Topic = { no: number; hi: string; en: string };
export type Period = { key: string; label_hi: string; label_en: string; state: 'past' | 'open' | 'closed'; last_date: string | null; topics: Topic[] };
export type EntryConfig = {
  open: boolean;
  periods: Period[];
  max_file_bytes: number;
  extensions: string[];
  max_text: number;
  /** countries whose readers can get the login OTP by SMS */
  sms_countries: string[];
};
export type SentEntry = {
  reg_no: string;
  period_hi: string;
  period_en: string;
  topic_hi: string;
  topic_en: string;
  kind: 'article' | 'poem';
  has_file: boolean;
  submitted_at: string;
};

const KEY = 'cache:entries:v1';

export const entriesApi = {
  config: () => request<EntryConfig>(`${API_URL}/contributions/config`),
  mine: (token: string) => request<{ data: SentEntry[] }>(`${API_URL}/me/contributions`, { token }),
  send: (fields: Record<string, string>, file: PickedFile | null, token: string) => {
    const fd = new FormData();
    for (const [k, v] of Object.entries(fields)) fd.append(k, v);
    if (file?.webFile) fd.append('file', file.webFile, file.name);
    else if (file) fd.append('file', { uri: file.uri, name: file.name, type: file.mimeType } as unknown as Blob);
    return request<{ entry: SentEntry }>(`${API_URL}/contributions`, { body: fd, token, timeoutMs: 180000 });
  },
};

type Ctx = { config: EntryConfig | null; open: Period[]; refresh: () => Promise<void> };
const EntriesContext = createContext<Ctx>({ config: null, open: [], refresh: async () => {} });

/** Loaded at start and whenever the reader comes back to the app, for the Home banner and the dot on the tab. */
export function EntriesProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<EntryConfig | null>(null);

  const refresh = useCallback(
    () =>
      entriesApi.config().then(
        (c) => {
          setConfig(c);
          AsyncStorage.setItem(KEY, JSON.stringify(c)).catch(() => {});
        },
        () => {}, // offline: the last known state stays
      ),
    [],
  );

  useEffect(() => {
    AsyncStorage.getItem(KEY).then(
      (raw) => raw && setConfig((cur) => cur ?? (JSON.parse(raw) as EntryConfig)),
      () => {},
    );
    refresh();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => sub.remove();
  }, [refresh]);

  const value = useMemo<Ctx>(() => ({ config, open: (config?.periods ?? []).filter((p) => p.state === 'open'), refresh }), [config, refresh]);
  return <EntriesContext.Provider value={value}>{children}</EntriesContext.Provider>;
}

export function useEntries(): Ctx {
  return useContext(EntriesContext);
}
