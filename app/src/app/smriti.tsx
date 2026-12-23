import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IssueCover } from '@/components/issue-cover';
import { ScreenHeader } from '@/components/screen-header';
import { fetchSmriti, type Issue } from '@/lib/api';
import { useSettings } from '@/lib/settings';
import { SMRITI } from '@/lib/smriti';
import { FONTS } from '@/lib/themes';

const PAD = 16;
const GAP = 14;

/** "Smriti Ke Sandarbh Se": earlier published writing in four categories. Opens in the same reader as the issues. */
export default function SmritiScreen() {
  const params = useLocalSearchParams<{ section?: string }>();
  const { theme, t, lang } = useSettings();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [section, setSection] = useState(() => SMRITI.find((s) => s.key === params.section)?.key ?? SMRITI[0].key);
  const [items, setItems] = useState<Issue[] | null>(null);
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    () =>
      fetchSmriti().then(
        (r) => {
          setItems(r.data);
          setError(false);
        },
        () => setError(true),
      ),
    [],
  );
  useEffect(() => {
    load();
  }, [load]);

  const shown = useMemo(() => (items ?? []).filter((i) => i.section === section), [items, section]);
  const columns = width >= 900 ? 5 : width >= 600 ? 3 : 2;
  const cardW = Math.floor((width - PAD * 2 - GAP * (columns - 1)) / columns);

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScreenHeader title={t('smritiTitle')} />
      <ScrollView
        contentContainerStyle={{ padding: PAD, paddingBottom: insets.bottom + 28 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
            tintColor={theme.primary}
            colors={[theme.primary]}
          />
        }
      >
        <View style={{ gap: 8, marginBottom: 20 }}>
          {SMRITI.map((s) => {
            const active = s.key === section;
            const count = (items ?? []).filter((i) => i.section === s.key).length;
            return (
              <Pressable
                key={s.key}
                onPress={() => setSection(s.key)}
                style={[styles.cat, { borderRadius: theme.radius, borderColor: active ? theme.primary : theme.line, backgroundColor: active ? theme.primary : theme.surface }]}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.catText, { color: active ? theme.onPrimary : theme.ink }]}>{s[lang]}</Text>
                {count > 0 && <Text style={[styles.count, { color: active ? theme.onPrimary : theme.muted }]}>{count}</Text>}
              </Pressable>
            );
          })}
        </View>
        {!items && !error ? (
          <ActivityIndicator color={theme.primary} style={{ marginTop: 30 }} />
        ) : !items ? (
          <View style={{ alignItems: 'center', gap: 14 }}>
            <Text style={[styles.empty, { color: theme.muted }]}>{t('loadError')}</Text>
            <Pressable onPress={load} style={[styles.retry, { backgroundColor: theme.primary }]} accessibilityRole="button">
              <Text style={{ color: theme.onPrimary, fontFamily: FONTS.bodyBold, fontSize: 16 }}>{t('retry')}</Text>
            </Pressable>
          </View>
        ) : shown.length === 0 ? (
          <Text style={[styles.empty, { color: theme.muted }]}>{t('smritiEmpty')}</Text>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: GAP, rowGap: 22 }}>
            {shown.map((i) => (
              <IssueCover key={i.id} issue={i} width={cardW} onPress={() => router.push({ pathname: '/issue/[id]', params: { id: String(i.id) } })} />
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  cat: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, paddingHorizontal: 14, paddingVertical: 11, gap: 10 },
  catText: { flex: 1, fontFamily: FONTS.bodyBold, fontSize: 16, lineHeight: 23 },
  count: { fontFamily: FONTS.bodyMedium, fontSize: 14.5 },
  empty: { fontFamily: FONTS.body, fontSize: 16, textAlign: 'center', marginTop: 20 },
  retry: { paddingHorizontal: 22, paddingVertical: 10, borderRadius: 999 },
});
