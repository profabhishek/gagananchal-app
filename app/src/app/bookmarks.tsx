import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CloseIcon } from '@/components/icons';
import { ScreenHeader } from '@/components/screen-header';
import { useSettings } from '@/lib/settings';
import { getBookmarks, removeBookmark, type Bookmark } from '@/lib/storage';
import { FONTS } from '@/lib/themes';

export default function BookmarksScreen() {
  const { theme, t, lang } = useSettings();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<Bookmark[]>([]);

  useFocusEffect(
    useCallback(() => {
      getBookmarks().then(setItems);
    }, []),
  );

  const titleOf = (b: Bookmark) => {
    const [hi, en] = b.issueTitle.split('|');
    return (lang === 'hi' ? hi : en) || hi || en || '';
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScreenHeader title={t('bookmarks')} />
      <FlatList
        data={items}
        keyExtractor={(b) => `${b.issueId}-${b.page}`}
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24, gap: 12 }}
        ListEmptyComponent={<Text style={[styles.empty, { color: theme.muted }]}>{t('noBookmarks')}</Text>}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push({ pathname: '/issue/[id]', params: { id: String(item.issueId), page: String(item.page) } })}
            style={[styles.row, { backgroundColor: theme.surface, borderColor: theme.line, borderRadius: theme.radius }]}
            accessibilityRole="button"
          >
            {item.thumb ? <Image source={{ uri: item.thumb }} style={styles.thumb} cachePolicy="disk" /> : <View style={[styles.thumb, { backgroundColor: theme.line }]} />}
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: theme.ink }]} numberOfLines={2}>
                {titleOf(item)}
              </Text>
              <Text style={[styles.page, { color: theme.accent }]}>
                {t('page')} {item.page}
              </Text>
            </View>
            <Pressable
              onPress={async () => {
                await removeBookmark(item.issueId, item.page);
                setItems(await getBookmarks());
              }}
              hitSlop={10}
              style={{ padding: 8 }}
              accessibilityRole="button"
              accessibilityLabel={t('remove')}
            >
              <CloseIcon color={theme.muted} size={20} />
            </Pressable>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { textAlign: 'center', marginTop: 60, fontFamily: FONTS.body, fontSize: 16, paddingHorizontal: 30, lineHeight: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 10, borderWidth: 1 },
  thumb: { width: 54, height: 70, borderRadius: 4 },
  title: { fontFamily: FONTS.bodyBold, fontSize: 16 },
  page: { fontFamily: FONTS.bodyMedium, fontSize: 14.5, marginTop: 2 },
});
