import * as Linking from 'expo-linking';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CheckIcon } from '@/components/icons';
import { OrnamentBand } from '@/components/ornament';
import { ScreenHeader } from '@/components/screen-header';
import { APP_VERSION, PRIVACY_URL, WEBSITE_URL } from '@/lib/config';
import { disablePush, enablePush } from '@/lib/notifications';
import { useSettings } from '@/lib/settings';
import { FONTS, THEME_ORDER, THEMES } from '@/lib/themes';

export default function SettingsScreen() {
  const { theme, t, lang, settings, update } = useSettings();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [pushNote, setPushNote] = useState<string | null>(null);
  const cardW = Math.floor((Math.min(width, 640) - 16 * 2 - 12) / 2);

  const onToggleNotifications = async (on: boolean) => {
    update({ notifications: on });
    setPushNote(null);
    if (on) {
      const r = await enablePush(lang);
      if (r === 'denied') setPushNote(t('notificationsDenied'));
    } else {
      await disablePush();
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScreenHeader title={t('settings')} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 30, maxWidth: 680, width: '100%', alignSelf: 'center' }}>
        <Text style={[styles.section, { color: theme.ink }]}>{t('theme')}</Text>
        <View style={styles.themeGrid}>
          {THEME_ORDER.map((id) => {
            const th = THEMES[id];
            const active = settings.theme === id;
            return (
              <Pressable
                key={id}
                onPress={() => update({ theme: id })}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={th.name[lang]}
                style={[styles.themeCard, { width: cardW, backgroundColor: th.bg, borderColor: active ? th.primary : th.line, borderWidth: active ? 2.5 : 1, borderRadius: th.radius + 4 }]}
              >
                <Text style={[styles.themeBrand, { color: th.primary, fontFamily: th.titleFont }]}>गगनांचल</Text>
                <OrnamentBand theme={th} height={14} />
                <View style={styles.swatches}>
                  {[th.primary, th.accent, th.accent2, th.readerBg].map((c, i) => (
                    <View key={i} style={[styles.swatch, { backgroundColor: c, borderColor: th.line }]} />
                  ))}
                </View>
                <View style={styles.themeFooter}>
                  <Text style={[styles.themeName, { color: th.ink }]}>{th.name[lang]}</Text>
                  {active && (
                    <View style={[styles.check, { backgroundColor: th.primary }]}>
                      <CheckIcon size={14} color={th.onPrimary} />
                    </View>
                  )}
                </View>
              </Pressable>
            );
          })}
        </View>

        <Text style={[styles.section, { color: theme.ink }]}>{t('language')}</Text>
        <View style={[styles.segment, { borderColor: theme.line, backgroundColor: theme.surface }]}>
          {(['hi', 'en'] as const).map((l) => {
            const active = settings.lang === l;
            return (
              <Pressable
                key={l}
                onPress={() => update({ lang: l })}
                style={[styles.segmentBtn, active && { backgroundColor: theme.primary }]}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.segmentText, { color: active ? theme.onPrimary : theme.ink }]}>{l === 'hi' ? 'हिंदी' : 'English'}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={[styles.section, { color: theme.ink }]}>{t('notifications')}</Text>
        <View style={[styles.row, { backgroundColor: theme.surface, borderColor: theme.line, borderRadius: theme.radius }]}>
          <Text style={[styles.rowText, { color: theme.ink, flex: 1 }]}>{t('notificationsHint')}</Text>
          <Switch
            value={settings.notifications}
            onValueChange={onToggleNotifications}
            trackColor={{ true: theme.primary, false: theme.line }}
            thumbColor="#fff"
          />
        </View>
        {pushNote && <Text style={[styles.note, { color: theme.primary }]}>{pushNote}</Text>}

        <Text style={[styles.section, { color: theme.ink }]}>{t('about')}</Text>
        <View style={[styles.about, { backgroundColor: theme.surface, borderColor: theme.line, borderRadius: theme.radius }]}>
          <Text style={[styles.aboutTitle, { color: theme.primary, fontFamily: theme.titleFont }]}>गगनांचल</Text>
          <Text style={[styles.rowText, { color: theme.muted }]}>{t('publisher')}</Text>
          <View style={{ marginVertical: 10 }}>
            <OrnamentBand theme={theme} height={12} />
          </View>
          <LinkRow label={t('website')} onPress={() => Linking.openURL(WEBSITE_URL)} />
          <LinkRow label={t('privacy')} onPress={() => Linking.openURL(PRIVACY_URL)} />
          <Text style={[styles.version, { color: theme.muted }]}>
            {t('version')} {APP_VERSION}
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

function LinkRow({ label, onPress }: { label: string; onPress: () => void }) {
  const { theme } = useSettings();
  return (
    <Pressable onPress={onPress} style={styles.linkRow} accessibilityRole="link">
      <Text style={[styles.rowText, { color: theme.primary, textDecorationLine: 'underline' }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { fontFamily: FONTS.bodyBold, fontSize: 18, marginTop: 22, marginBottom: 10 },
  themeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  themeCard: { padding: 12, overflow: 'hidden' },
  themeBrand: { fontSize: 24, lineHeight: 38 },
  swatches: { flexDirection: 'row', gap: 6, marginTop: 10 },
  swatch: { width: 20, height: 20, borderRadius: 10, borderWidth: 1 },
  themeFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  themeName: { fontFamily: FONTS.bodyBold, fontSize: 15.5 },
  check: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  segment: { flexDirection: 'row', borderWidth: 1, borderRadius: 999, padding: 4 },
  segmentBtn: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 999 },
  segmentText: { fontFamily: FONTS.bodyBold, fontSize: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderWidth: 1 },
  rowText: { fontFamily: FONTS.body, fontSize: 15.5 },
  note: { fontFamily: FONTS.body, fontSize: 14, marginTop: 8 },
  about: { padding: 16, borderWidth: 1 },
  aboutTitle: { fontSize: 26, lineHeight: 40 },
  linkRow: { paddingVertical: 8 },
  version: { fontFamily: FONTS.body, fontSize: 13, marginTop: 10 },
});
