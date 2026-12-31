import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScreenHeader } from '@/components/screen-header';
import { SmritiCard } from '@/components/smriti-card';
import { CREAM, GOLD, Motif, SMRITI_COLORS } from '@/components/smriti-section';
import { fetchSmriti, type Issue, type SmritiKey } from '@/lib/api';
import { useSettings } from '@/lib/settings';
import { SMRITI } from '@/lib/smriti';
import { FONTS } from '@/lib/themes';

const PAD = 16;
const GAP = 12;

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
  const current = SMRITI.find((s) => s.key === section)!;
  const columns = width >= 1000 ? 3 : width >= 640 ? 2 : 1;
  const cardW = Math.floor((width - PAD * 2 - GAP * (columns - 1)) / columns);


  // brings the chosen category into view in the sideways row
  const chips = useRef<ComponentRef<typeof ScrollView>>(null);
  const chipX = useRef<Partial<Record<SmritiKey, number>>>({});
  const showChip = (key: SmritiKey) => chips.current?.scrollTo({ x: Math.max(0, (chipX.current[key] ?? 0) - PAD), animated: true });

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScreenHeader title={t('smritiTitle')} />
      <ScrollView ref={chips} horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={styles.chips}>
        {SMRITI.map((s) => {
          const active = s.key === section;
          return (
            <Pressable
              key={s.key}
              onLayout={(e) => {
                chipX.current[s.key] = e.nativeEvent.layout.x;
                if (s.key === section) showChip(s.key);
              }}
              onPress={() => {
                setSection(s.key);
                showChip(s.key);
              }}
              style={[styles.chip, { borderColor: active ? SMRITI_COLORS[s.key] : theme.line, backgroundColor: active ? SMRITI_COLORS[s.key] : theme.surface }]}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.chipText, { color: active ? CREAM : theme.ink }]}>{s[lang]}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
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
        <View style={[styles.banner, { backgroundColor: SMRITI_COLORS[section], borderRadius: theme.radius + 6 }]}>
          <View style={styles.motif} pointerEvents="none">
            <Motif name={section} size={118} />
          </View>
          <Text style={styles.bannerTitle}>{current[lang]}</Text>
          {shown.length > 0 && (
            <Text style={styles.bannerCount}>
              {shown.length} {t(shown.length === 1 ? 'smritiEntry' : 'smritiEntries')}
            </Text>
          )}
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
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: GAP }}>
            {shown.map((i) => (
              <SmritiCard key={i.id} issue={i} width={cardW} color={SMRITI_COLORS[section]} onPress={() => router.push({ pathname: '/issue/[id]', params: { id: String(i.id) } })} />
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { paddingHorizontal: PAD, paddingTop: 10, gap: 8 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 15, minHeight: 42, justifyContent: 'center' },
  chipText: { fontFamily: FONTS.bodyBold, fontSize: 15, lineHeight: 22 },
  banner: { overflow: 'hidden', minHeight: 92, justifyContent: 'center', paddingLeft: 18, paddingRight: 92, paddingVertical: 14, marginBottom: 14 },
  motif: { position: 'absolute', right: -18, top: -12, opacity: 0.45 },
  bannerTitle: { fontFamily: FONTS.title, fontSize: 24, lineHeight: 37, color: CREAM },
  bannerCount: { fontFamily: FONTS.bodyMedium, fontSize: 14.5, lineHeight: 21, color: GOLD },
  empty: { fontFamily: FONTS.body, fontSize: 16, textAlign: 'center', marginTop: 20 },
  retry: { paddingHorizontal: 22, paddingVertical: 10, borderRadius: 999 },
});
