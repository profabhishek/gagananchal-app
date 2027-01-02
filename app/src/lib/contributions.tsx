import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { API_URL } from './config';
import type { PickedFile } from './form-api';
import { request } from './http';

/** Articles and poems, sent for a two-month issue, on a topic, or in the general section: what is open, and sending an entry. */

/** A topic open for entries; it has no months. An issue's own topic (topic_hi/en of a period) is fixed by ICCR. */
export type Topic = { id: number; hi: string; en: string };
export type Period = { key: string; label_hi: string; label_en: string; state: 'past' | 'open' | 'closed'; topic_hi?: string | null; topic_en?: string | null };
/** Parts of the Submit tab that the admin switches on and off. */
export type Sections = { entries: boolean; general: boolean; scholar_form: boolean };
export type EntryConfig = {
  open: boolean;
  /** switched on and off by the admin */
  sections?: Partial<Sections>;
  periods: Period[];
  topics?: Topic[];
  max_file_bytes: number;
  extensions: string[];
  max_text: number;
  min_words?: number;
  max_words?: number;
};
export type SentEntry = {
  reg_no: string;
  section?: 'period' | 'topic' | 'general';
  period_hi: string;
  period_en: string;
  topic_hi: string | null;
  topic_en: string | null;
  kind: 'article' | 'poem';
  has_file: boolean;
  submitted_at: string;
  // what was written in the form
  name?: string;
  email?: string;
  phone?: string;
  body?: string | null;
  file_name?: string | null;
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

type Ctx = {
  config: EntryConfig | null;
  /** two-month issues open for entries */
  periods: Period[];
  /** topics open for entries */
  topics: Topic[];
  isOpen: boolean;
  sections: Sections;
  /** word limit of an article */
  words: { min: number; max: number };
  refresh: () => Promise<void>;
};
/** Until the server has answered. A server that does not know the general section yet does not accept it. */
const AT_FIRST: Sections = { entries: true, general: false, scholar_form: false };
const WORDS = { min: 3000, max: 5000 };

export const countWords = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;
const EntriesContext = createContext<Ctx>({ config: null, periods: [], topics: [], isOpen: false, sections: AT_FIRST, words: WORDS, refresh: async () => {} });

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

  const value = useMemo<Ctx>(() => {
    const sections = { ...AT_FIRST, ...config?.sections };
    const words = { min: config?.min_words ?? WORDS.min, max: config?.max_words ?? WORDS.max };
    const periods = sections.entries ? (config?.periods ?? []).filter((p) => p.state === 'open') : [];
    const topics = sections.entries ? (config?.topics ?? []) : [];
    return { config, periods, topics, isOpen: periods.length + topics.length > 0 || sections.general, sections, words, refresh };
  }, [config, refresh]);
  return <EntriesContext.Provider value={value}>{children}</EntriesContext.Provider>;
}

export function useEntries(): Ctx {
  return useContext(EntriesContext);
}
