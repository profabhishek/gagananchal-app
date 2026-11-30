import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { t as translate, type Lang, type StringKey } from './i18n';
import { readJson, writeJson } from './storage';
import { THEMES, type Theme, type ThemeId } from './themes';

type Settings = { theme: ThemeId; lang: Lang; notifications: boolean };
const DEFAULTS: Settings = { theme: 'heritage', lang: 'hi', notifications: true };
const KEY = 'settings:v1';

type Ctx = {
  ready: boolean;
  settings: Settings;
  theme: Theme;
  lang: Lang;
  t: (key: StringKey) => string;
  update: (patch: Partial<Settings>) => void;
};

const SettingsContext = createContext<Ctx | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    readJson<Partial<Settings>>(KEY, {}).then((saved) => {
      setSettings((s) => ({ ...s, ...saved, theme: saved.theme && THEMES[saved.theme] ? saved.theme : s.theme }));
      setReady(true);
    });
  }, []);

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((s) => {
      const next = { ...s, ...patch };
      writeJson(KEY, next);
      return next;
    });
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      ready,
      settings,
      theme: THEMES[settings.theme],
      lang: settings.lang,
      t: (key: StringKey) => translate(settings.lang, key),
      update,
    }),
    [ready, settings, update],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): Ctx {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside SettingsProvider');
  return ctx;
}
