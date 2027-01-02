import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';

import { BrandBar } from '@/components/brand-bar';
import { BackIcon, ChevronDown, ChevronRight, CloseIcon, PenIcon, SearchIcon } from '@/components/icons';
import { IssueCover } from '@/components/issue-cover';
import { PickerSheet } from '@/components/picker-sheet';
import { SmritiSection } from '@/components/smriti-section';
import { fetchIssues, readCachedIssues, type Issue } from '@/lib/api';
import { useEntries } from '@/lib/contributions';
import { issueHeading, issueSubheading } from '@/lib/i18n';
import { useSettings } from '@/lib/settings';
import { getAllProgress, type Progress } from '@/lib/storage';
import { FONTS } from '@/lib/themes';

const H_PAD = 18;
const GAP = 16;

export default function ShelfScreen() {
  const { theme, t, lang } = useSettings();
  const { width } = useWindowDimensions();
  const { periods, topics, sections, isOpen, refresh: refreshEntries } = useEntries();
  // "मार्च–अप्रैल 2027 · 3 विषय"
  const invited = [
    ...periods.map((p) => (lang === 'hi' ? p.label_hi : p.label_en)),
    ...(!periods.length && !topics.length && sections.general ? [t('general')] : []),
    ...(topics.length > 1 ? [`${topics.length} ${t('topicsCount')}`] : topics.map((x) => (lang === 'hi' ? x.hi : x.en))),
  ].join(' · ');

  const [issues, setIssues] = useState<Issue[] | null>(null);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState(false);
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [progress, setProgress] = useState<Record<string, Progress>>({});

  const [query, setQuery] = useState('');
  const [year, setYear] = useState<number | null>(null);
  const [volume, setVolume] = useState<number | null>(null);
  const [specialOnly, setSpecialOnly] = useState(false);
  const [sheet, setSheet] = useState<'year' | 'volume' | null>(null);

  // Loads the list; state is only set when the request finishes (promise callbacks).
  const load = useCallback(
    () =>
      fetchIssues().then(
        (res) => {
          setIssues(res.data);
          setOffline(res.fromCache);
          setError(false);
          setErrorDetail(null);
        },
        (e: unknown) => {
          setError(true);
          setErrorDetail(e instanceof Error ? e.message : String(e));
        },
      ),
    [],
  );

  useEffect(() => {
    // Show the saved copy instantly, then refresh from the server.
    readCachedIssues().then((cached) => cached && setIssues((cur) => cur ?? cached));
    load();
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      getAllProgress().then(setProgress);
    }, []),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([load(), refreshEntries()]);
    setRefreshing(false);
  };

  const filtersActive = !!query.trim() || year !== null || volume !== null || specialOnly;

  const filtered = useMemo(() => {
    if (!issues) return [];
    const q = query.trim().toLowerCase();
    return issues.filter((i) => {
      if (year !== null && i.year !== year) return false;
      if (volume !== null && i.volume !== volume) return false;
      if (specialOnly && !i.is_special) return false;
      if (!q) return true;
      const hay = [i.title, i.title_hi, issueHeading(i, 'hi'), issueHeading(i, 'en'), issueSubheading(i, lang), String(i.year ?? '')]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [issues, query, year, volume, specialOnly, lang]);

  const latest = !filtersActive ? filtered[0] : undefined;
  const gridItems = latest ? filtered.slice(1) : filtered;

  const years = useMemo(() => [...new Set((issues ?? []).map((i) => i.year).filter((y): y is number => !!y))].sort((a, b) => b - a), [issues]);
  // with a year chosen, only what that year has is offered
  const inYear = useMemo(() => (issues ?? []).filter((i) => year === null || i.year === year), [issues, year]);
  const volumes = useMemo(() => [...new Set(inYear.map((i) => i.volume).filter((v): v is number => !!v))].sort((a, b) => b - a), [inYear]);
  const hasSpecial = inYear.some((i) => i.is_special);

  const chooseYear = (y: number | null) => {
    const there = (issues ?? []).filter((i) => y === null || i.year === y);
    setYear(y);
    // a volume or "special" left over from another year would show nothing
    if (volume !== null && !there.some((i) => i.volume === volume)) setVolume(null);
    if (specialOnly && !there.some((i) => i.is_special)) setSpecialOnly(false);
  };
  const clearFilters = useCallback(() => {
    setQuery('');
    setYear(null);
    setVolume(null);
    setSpecialOnly(false);
  }, []);

  const listRef = useRef<FlatList<Issue>>(null);
  // the page gets shorter or longer when filters go on or off, so start from its top
  useEffect(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [filtersActive]);

  // the phone's back button leaves the filtered list first
  useFocusEffect(
    useCallback(() => {
      if (!filtersActive) return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        clearFilters();
        return true;
      });
      return () => sub.remove();
    }, [filtersActive, clearFilters]),
  );

  const lastRead = findLastRead(progress, issues);

  const columns = width >= 1100 ? 5 : width >= 820 ? 4 : width >= 560 ? 3 : 2;
  const cardWidth = Math.floor((width - H_PAD * 2 - GAP * (columns - 1)) / columns);
  const open = (id: number) => router.push({ pathname: '/issue/[id]', params: { id: String(id) } });

  const header = (
    <View>
      <BrandBar>
        <Text style={[styles.brand, { color: theme.primary, fontFamily: theme.titleFont }]}>गगनांचल</Text>
        <Text style={[styles.tagline, { color: theme.muted }]} numberOfLines={1}>
          {t('tagline')}
        </Text>
        <Text style={[styles.taglineOrg, { color: theme.ink }]}>{t('taglineOrg')}</Text>
      </BrandBar>

      {offline && (
        <View style={[styles.notice, { backgroundColor: theme.surface, borderColor: theme.line }]}>
          <Text style={{ color: theme.muted, fontFamily: FONTS.body }}>{t('offline')}</Text>
        </View>
      )}

      {filtersActive && (
        <Pressable onPress={clearFilters} style={[styles.backRow, { backgroundColor: theme.surface, borderColor: theme.line, borderRadius: theme.radius }]} accessibilityRole="button">
          <BackIcon color={theme.primary} />
          <Text style={[styles.backText, { color: theme.primary }]}>{t('backHome')}</Text>
          <Text style={[styles.backCount, { color: theme.muted }]}>
            {filtered.length} {lang === 'en' && filtered.length === 1 ? 'issue' : t('issuesCount')}
          </Text>
        </Pressable>
      )}

      {latest && (
        <View style={[styles.hero, { backgroundColor: theme.surface, borderColor: theme.line, borderRadius: theme.radius }]}>
          <Pressable onPress={() => open(latest.id)} accessibilityRole="button" accessibilityLabel={issueHeading(latest, lang)}>
            <View style={[styles.heroCover, { width: Math.min(170, width * 0.38) }]}>
              {latest.cover && <Image source={{ uri: latest.cover }} style={StyleSheet.absoluteFill} contentFit="cover" transition={250} cachePolicy="disk" />}
            </View>
          </Pressable>
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <View style={[styles.newBadge, { backgroundColor: theme.accent }]}>
              <Text style={styles.newBadgeText}>{t('latest')}</Text>
            </View>
            <Text style={[styles.heroTitle, { color: theme.ink, fontFamily: theme.titleFont }]}>{issueHeading(latest, lang)}</Text>
            {!!issueSubheading(latest, lang) && <Text style={[styles.heroSub, { color: theme.muted }]}>{issueSubheading(latest, lang)}</Text>}
            {latest.page_count > 0 && (
              <Text style={[styles.heroSub, { color: theme.muted }]}>
                {latest.page_count} {t('pages')}
              </Text>
            )}
            <Pressable onPress={() => open(latest.id)} style={[styles.readBtn, { backgroundColor: theme.primary }]} accessibilityRole="button">
              <Text style={[styles.readBtnText, { color: theme.onPrimary }]}>{t('readNow')}</Text>
            </Pressable>
          </View>
        </View>
      )}

      {lastRead && !filtersActive && (
        <Pressable
          onPress={() => open(lastRead.issue.id)}
          style={[styles.continueCard, { backgroundColor: theme.surface, borderColor: theme.line, borderRadius: theme.radius }]}
          accessibilityRole="button"
        >
          {lastRead.issue.cover && <Image source={{ uri: lastRead.issue.cover }} style={styles.continueThumb} cachePolicy="disk" />}
          <View style={{ flex: 1 }}>
            <Text style={[styles.kicker, { color: theme.accent }]}>{t('continueReading')}</Text>
            <Text style={[styles.continueTitle, { color: theme.ink }]} numberOfLines={1}>
              {issueHeading(lastRead.issue, lang)}
            </Text>
            <Text style={{ color: theme.muted, fontFamily: FONTS.body }}>
              {t('page')} {lastRead.p.page} {t('of')} {lastRead.p.total}
            </Text>
            <View style={[styles.track, { backgroundColor: theme.line }]}>
              <View style={[styles.trackFill, { backgroundColor: theme.primary, width: `${(lastRead.p.page / lastRead.p.total) * 100}%` }]} />
            </View>
          </View>
        </Pressable>
      )}

      {isOpen && !filtersActive && (
        <Pressable
          onPress={() => router.navigate('/form')}
          style={[styles.invite, { backgroundColor: theme.primary, borderRadius: theme.radius }]}
          accessibilityRole="button"
        >
          <PenIcon color={theme.onPrimary} size={30} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.inviteTitle, { color: theme.onPrimary }]}>{t('entriesOpen')}</Text>
            <Text style={[styles.inviteText, { color: theme.onPrimary }]} numberOfLines={1}>
              {invited}
            </Text>
          </View>
          <ChevronRight color={theme.onPrimary} />
        </Pressable>
      )}

      {!filtersActive && <SmritiSection />}

      <Text style={[styles.section, { color: theme.ink }]}>{t('previousIssues')}</Text>

      <View style={[styles.search, { backgroundColor: theme.surface, borderColor: theme.line, borderRadius: theme.radius + 4 }]}>
        <SearchIcon color={theme.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('search')}
          placeholderTextColor={theme.muted}
          style={[styles.searchInput, { color: theme.ink }]}
          returnKeyType="search"
          autoCorrect={false}
        />
        {!!query && (
          <Pressable onPress={() => setQuery('')} hitSlop={10} accessibilityLabel={t('clear')}>
            <CloseIcon size={18} color={theme.muted} />
          </Pressable>
        )}
      </View>

      <View style={styles.chips}>
        <Chip label={year ? `${t('year')} ${year}` : t('year')} active={year !== null} onPress={() => setSheet('year')} dropdown />
        {volumes.length > 0 && (
          <Chip label={volume ? `${t('volume')} ${volume}` : t('volumeFilter')} active={volume !== null} onPress={() => setSheet('volume')} dropdown />
        )}
        {hasSpecial && <Chip label={t('special')} active={specialOnly} onPress={() => setSpecialOnly((v) => !v)} />}
        {filtersActive && (
          <Pressable
            onPress={clearFilters}
            style={styles.clearBtn}
          >
            <Text style={{ color: theme.primary, fontFamily: FONTS.bodyBold }}>{t('clear')}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );

  if (!issues && error) {
    return (
      <View style={[styles.center, { backgroundColor: theme.bg }]}>
        <Text style={[styles.brand, { color: theme.primary, fontFamily: theme.titleFont }]}>गगनांचल</Text>
        <Text style={{ color: theme.muted, fontFamily: FONTS.body, marginVertical: 12 }}>{t('loadError')}</Text>
        <Pressable onPress={load} style={[styles.readBtn, { backgroundColor: theme.primary, alignSelf: 'center' }]}>
          <Text style={[styles.readBtnText, { color: theme.onPrimary }]}>{t('retry')}</Text>
        </Pressable>
        {/* Technical reason, so problems can be diagnosed from a screenshot. */}
        {!!errorDetail && (
          <Text selectable style={[styles.errorDetail, { color: theme.muted }]}>
            {errorDetail}
          </Text>
        )}
      </View>
    );
  }

  if (!issues) {
    return (
      <View style={[styles.center, { backgroundColor: theme.bg }]}>
        <Text style={[styles.brand, { color: theme.primary, fontFamily: theme.titleFont }]}>गगनांचल</Text>
        <ActivityIndicator color={theme.primary} style={{ marginTop: 16 }} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <FlatList
        ref={listRef}
        key={`grid-${columns}`}
        data={gridItems}
        keyExtractor={(i) => String(i.id)}
        numColumns={columns}
        ListHeaderComponent={header}
        columnWrapperStyle={columns > 1 ? { gap: GAP, paddingHorizontal: H_PAD } : undefined}
        contentContainerStyle={{ paddingBottom: 32, gap: 22 }}
        renderItem={({ item }) => {
          const p = progress[String(item.id)];
          return <IssueCover issue={item} width={cardWidth} onPress={() => open(item.id)} progress={p ? p.page / p.total : undefined} />;
        }}
        ListEmptyComponent={
          filtersActive ? <Text style={[styles.empty, { color: theme.muted }]}>{t('noResults')}</Text> : undefined
        }
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.primary} colors={[theme.primary]} />}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={8}
        windowSize={7}
      />

      <PickerSheet
        visible={sheet === 'year'}
        title={t('year')}
        options={[{ value: null, label: t('all') }, ...years.map((y) => ({ value: y, label: String(y) }))]}
        selected={year}
        onSelect={chooseYear}
        onClose={() => setSheet(null)}
      />
      <PickerSheet
        visible={sheet === 'volume'}
        title={t('volumeFilter')}
        options={[{ value: null, label: t('all') }, ...volumes.map((v) => ({ value: v, label: `${t('volume')} ${v}` }))]}
        selected={volume}
        onSelect={setVolume}
        onClose={() => setSheet(null)}
      />
    </View>
  );
}

/** Most recently read issue that is part-way through, for the "continue reading" card. */
function findLastRead(progress: Record<string, Progress>, issues: Issue[] | null) {
  const list = Object.values(progress).sort((a, b) => b.updatedAt - a.updatedAt);
  for (const p of list) {
    const issue = issues?.find((i) => i.id === p.issueId);
    if (issue && p.page > 1 && p.page < p.total) return { issue, p };
  }
  return null;
}

function Chip({ label, active, onPress, dropdown }: { label: string; active: boolean; onPress: () => void; dropdown?: boolean }) {
  const { theme } = useSettings();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={[
        styles.chip,
        { borderColor: active ? theme.primary : theme.line, backgroundColor: active ? theme.primary : theme.surface },
      ]}
    >
      <Text style={[styles.chipText, { color: active ? theme.onPrimary : theme.ink }]}>{label}</Text>
      {dropdown && <ChevronDown color={active ? theme.onPrimary : theme.muted} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  brand: { fontSize: 34, lineHeight: 50, textAlign: 'center' },
  taglineOrg: { fontFamily: FONTS.bodyMedium, fontSize: 12.5, lineHeight: 18, textAlign: 'center' },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginHorizontal: H_PAD, marginTop: 14, paddingHorizontal: 10, minHeight: 48, borderWidth: 1 },
  backText: { flex: 1, fontFamily: FONTS.bodyBold, fontSize: 16, lineHeight: 24 },
  backCount: { fontFamily: FONTS.bodyMedium, fontSize: 14, lineHeight: 21 },
  tagline: { fontFamily: FONTS.body, fontSize: 13, marginTop: -6, textAlign: 'center' },
  notice: { marginHorizontal: H_PAD, marginTop: 12, padding: 10, borderRadius: 8, borderWidth: 1 },
  invite: { flexDirection: 'row', alignItems: 'center', gap: 14, marginHorizontal: H_PAD, marginTop: 14, paddingHorizontal: 14, paddingVertical: 10 },
  inviteTitle: { fontFamily: FONTS.bodyBold, fontSize: 17.5, lineHeight: 25 },
  inviteText: { fontFamily: FONTS.body, fontSize: 14.5, lineHeight: 21 },
  continueCard: { flexDirection: 'row', gap: 14, alignItems: 'center', marginHorizontal: H_PAD, marginTop: 16, padding: 12, borderWidth: 1 },
  continueThumb: { width: 52, height: 68, borderRadius: 4 },
  kicker: { fontFamily: FONTS.bodyBold, fontSize: 12.5, letterSpacing: 0.3 },
  continueTitle: { fontFamily: FONTS.bodyBold, fontSize: 16 },
  track: { height: 4, borderRadius: 2, marginTop: 6, overflow: 'hidden' },
  trackFill: { height: 4 },
  hero: { flexDirection: 'row', gap: 18, marginHorizontal: H_PAD, marginTop: 18, padding: 16, borderWidth: 1 },
  heroCover: {
    aspectRatio: 612 / 792,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: '#ddd',
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  newBadge: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 2, borderRadius: 999, marginBottom: 8 },
  newBadgeText: { color: '#fff', fontFamily: FONTS.bodyBold, fontSize: 12 },
  heroTitle: { fontSize: 23, lineHeight: 34 },
  heroSub: { fontFamily: FONTS.body, fontSize: 14.5 },
  readBtn: { alignSelf: 'flex-start', marginTop: 14, paddingHorizontal: 22, paddingVertical: 10, borderRadius: 999 },
  readBtnText: { fontFamily: FONTS.bodyBold, fontSize: 16 },
  section: { fontFamily: FONTS.bodyBold, fontSize: 20, marginHorizontal: H_PAD, marginTop: 26, marginBottom: 10 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: H_PAD, paddingHorizontal: 12, borderWidth: 1, height: 46 },
  searchInput: { flex: 1, fontFamily: FONTS.body, fontSize: 16, paddingVertical: 0 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginHorizontal: H_PAD, marginTop: 12, marginBottom: 4 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 14, height: 36, borderRadius: 999, borderWidth: 1 },
  chipText: { fontFamily: FONTS.bodyMedium, fontSize: 14.5 },
  clearBtn: { justifyContent: 'center', paddingHorizontal: 8 },
  empty: { textAlign: 'center', marginTop: 30, fontFamily: FONTS.body, fontSize: 15 },
  errorDetail: { marginTop: 22, fontSize: 11.5, textAlign: 'center', opacity: 0.8, maxWidth: 340 },
});
