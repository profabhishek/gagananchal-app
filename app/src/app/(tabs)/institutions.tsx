import * as Linking from 'expo-linking';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Platform, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';

import { BrandBar } from '@/components/brand-bar';
import { CloseIcon, GlobeIcon, MailIcon, PhoneIcon, PinIcon, SearchIcon } from '@/components/icons';
import { fetchInstitutions, type Institution } from '@/lib/api';
import { useSettings } from '@/lib/settings';
import { FONTS } from '@/lib/themes';

export default function InstitutionsScreen() {
  const { theme, t } = useSettings();
  const [items, setItems] = useState<Institution[] | null>(null);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string | null>(null);

  const load = useCallback(
    () =>
      fetchInstitutions().then(
        (res) => {
          setItems(res.data);
          setOffline(res.fromCache);
          setError(false);
        },
        () => setError(true),
      ),
    [],
  );

  useEffect(() => {
    load();
  }, [load]);

  const categories = useMemo(
    () => [...new Set((items ?? []).map((i) => i.category?.trim()).filter((c): c is string => !!c))].sort((a, b) => a.localeCompare(b)),
    [items],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (items ?? []).filter((i) => {
      if (category && i.category?.trim() !== category) return false;
      if (!q) return true;
      return [i.name, i.name_hi, i.city, i.state, i.country, i.category].join(' ').toLowerCase().includes(q);
    });
  }, [items, query, category]);

  const header = (
    <View style={{ marginBottom: 12 }}>
      <Text style={[styles.intro, { color: theme.muted }]}>{t('institutionsIntro')}</Text>
      {offline && (
        <View style={[styles.notice, { backgroundColor: theme.surface, borderColor: theme.line }]}>
          <Text style={{ color: theme.muted, fontFamily: FONTS.body }}>{t('offline')}</Text>
        </View>
      )}
      {(items?.length ?? 0) > 0 && (
        <View style={[styles.search, { backgroundColor: theme.surface, borderColor: theme.line, borderRadius: theme.radius + 4 }]}>
          <SearchIcon color={theme.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('searchInstitutions')}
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
      )}
      {categories.length > 1 && (
        <View style={styles.chips}>
          {[null, ...categories].map((c) => {
            const active = category === c;
            return (
              <Pressable
                key={c ?? '_all'}
                onPress={() => setCategory(c)}
                style={[styles.chip, { borderColor: active ? theme.primary : theme.line, backgroundColor: active ? theme.primary : theme.surface }]}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.chipText, { color: active ? theme.onPrimary : theme.ink }]}>{c ?? t('all')}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <BrandBar>
        <Text style={[styles.title, { color: theme.primary, fontFamily: theme.titleFont }]} numberOfLines={1}>
          {t('institutionsTitle')}
        </Text>
      </BrandBar>
      {!items && !error ? (
        <ActivityIndicator color={theme.primary} style={{ marginTop: 40 }} />
      ) : !items && error ? (
        <View style={styles.center}>
          <Text style={[styles.empty, { color: theme.muted }]}>{t('institutionsLoadError')}</Text>
          <Pressable onPress={load} style={[styles.retry, { backgroundColor: theme.primary }]} accessibilityRole="button">
            <Text style={{ color: theme.onPrimary, fontFamily: FONTS.bodyBold, fontSize: 16 }}>{t('retry')}</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(i) => String(i.id)}
          ListHeaderComponent={header}
          contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
          ItemSeparatorComponent={Separator}
          renderItem={({ item }) => <InstitutionCard item={item} />}
          ListEmptyComponent={<Text style={[styles.empty, { color: theme.muted }]}>{items?.length ? t('noInstitutionsMatch') : t('noInstitutions')}</Text>}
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
          keyboardShouldPersistTaps="handled"
        />
      )}
    </View>
  );
}

const Separator = () => <View style={{ height: 12 }} />;

function InstitutionCard({ item }: { item: Institution }) {
  const { theme, t, lang } = useSettings();
  const [expanded, setExpanded] = useState(false);
  const primary = lang === 'hi' ? item.name_hi || item.name : item.name;
  const secondary = lang === 'hi' ? (item.name_hi ? item.name : null) : item.name_hi;
  const place = [item.city, item.state, item.country].filter(Boolean).join(', ');
  const longText = (item.description?.length ?? 0) > 180;

  const mapQuery = encodeURIComponent([item.name, item.address, place].filter(Boolean).join(', '));
  const mapUrl = Platform.OS === 'ios' ? `https://maps.apple.com/?q=${mapQuery}` : `geo:0,0?q=${mapQuery}`;
  const phone = item.phone?.split(/[,/]/)[0]?.replace(/[^\d+]/g, '');
  const website = item.website && /^https?:\/\//i.test(item.website) ? item.website : null;
  const open = (url: string) => Linking.openURL(url).catch(() => {});

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.line, borderRadius: theme.radius }]}>
      {!!item.category && <Text style={[styles.kicker, { color: theme.accent }]}>{item.category}</Text>}
      <Text style={[styles.name, { color: theme.ink }]}>{primary}</Text>
      {!!secondary && <Text style={[styles.secondary, { color: theme.muted }]}>{secondary}</Text>}
      {!!place && (
        <View style={styles.placeRow}>
          <PinIcon size={15} color={theme.muted} />
          <Text style={[styles.place, { color: theme.muted }]}>{place}</Text>
        </View>
      )}
      {!!item.address && <Text style={[styles.address, { color: theme.muted }]}>{item.address}</Text>}
      {!!item.description && (
        <>
          <Text style={[styles.desc, { color: theme.ink }]} numberOfLines={expanded || !longText ? undefined : 3}>
            {item.description}
          </Text>
          {longText && (
            <Pressable onPress={() => setExpanded((v) => !v)} hitSlop={6} accessibilityRole="button">
              <Text style={[styles.more, { color: theme.primary }]}>{expanded ? t('showLess') : t('showMore')}</Text>
            </Pressable>
          )}
        </>
      )}
      <View style={styles.actions}>
        {website && <Action label={t('websiteBtn')} icon={<GlobeIcon color={theme.primary} />} onPress={() => open(website)} />}
        {!!item.email && <Action label={t('emailBtn')} icon={<MailIcon color={theme.primary} />} onPress={() => open(`mailto:${item.email}`)} />}
        {!!phone && <Action label={t('callBtn')} icon={<PhoneIcon color={theme.primary} />} onPress={() => open(`tel:${phone}`)} />}
        {(!!item.address || !!place) && <Action label={t('mapBtn')} icon={<PinIcon color={theme.primary} />} onPress={() => open(mapUrl)} />}
      </View>
    </View>
  );
}

function Action({ label, icon, onPress }: { label: string; icon: React.ReactNode; onPress: () => void }) {
  const { theme } = useSettings();
  return (
    <Pressable onPress={onPress} style={[styles.action, { borderColor: theme.line }]} accessibilityRole="button" accessibilityLabel={label}>
      {icon}
      <Text style={[styles.actionText, { color: theme.primary }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 26, lineHeight: 42, textAlign: 'center' },
  intro: { fontFamily: FONTS.body, fontSize: 15, marginBottom: 12, textAlign: 'center' },
  notice: { marginBottom: 12, padding: 10, borderRadius: 8, borderWidth: 1 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, borderWidth: 1, height: 46 },
  searchInput: { flex: 1, fontFamily: FONTS.body, fontSize: 16, paddingVertical: 0 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12, marginBottom: 2 },
  chip: { paddingHorizontal: 14, height: 34, borderRadius: 999, borderWidth: 1, justifyContent: 'center' },
  chipText: { fontFamily: FONTS.bodyMedium, fontSize: 14 },
  center: { alignItems: 'center', padding: 30 },
  retry: { marginTop: 14, paddingHorizontal: 22, paddingVertical: 10, borderRadius: 999 },
  empty: { textAlign: 'center', marginTop: 40, fontFamily: FONTS.body, fontSize: 16, paddingHorizontal: 20 },
  card: { padding: 14, borderWidth: 1 },
  kicker: { fontFamily: FONTS.bodyBold, fontSize: 12.5, letterSpacing: 0.3, marginBottom: 2 },
  name: { fontFamily: FONTS.bodyBold, fontSize: 17.5, lineHeight: 25 },
  secondary: { fontFamily: FONTS.body, fontSize: 14.5 },
  placeRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  place: { fontFamily: FONTS.bodyMedium, fontSize: 14 },
  address: { fontFamily: FONTS.body, fontSize: 13.5, marginTop: 2 },
  desc: { fontFamily: FONTS.body, fontSize: 15, lineHeight: 22, marginTop: 8 },
  more: { fontFamily: FONTS.bodyBold, fontSize: 14, marginTop: 4 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, height: 36 },
  actionText: { fontFamily: FONTS.bodyBold, fontSize: 14 },
});
