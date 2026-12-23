import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { ScreenHeader } from '@/components/screen-header';
import { useAuth } from '@/lib/auth';
import { useSettings } from '@/lib/settings';
import { social } from '@/lib/social';
import { FONTS } from '@/lib/themes';

/** Readers whose comments this reader has chosen not to see. */
export default function BlockedScreen() {
  const { theme, t } = useSettings();
  const { token } = useAuth();
  const [items, setItems] = useState<{ id: number; name: string | null }[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!token) return;
    social.blocks(token).then(
      (r) => setItems(r.data),
      () => setError(true),
    );
  }, [token]);

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScreenHeader title={t('blockedReaders')} />
      {!items && !error ? (
        <ActivityIndicator color={theme.primary} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={items ?? []}
          keyExtractor={(i) => String(i.id)}
          contentContainerStyle={{ padding: 16, gap: 10 }}
          ListEmptyComponent={<Text style={[styles.empty, { color: theme.muted }]}>{t(error ? 'noInternet' : 'noBlocked')}</Text>}
          renderItem={({ item }) => (
            <View style={[styles.row, { backgroundColor: theme.surface, borderColor: theme.line, borderRadius: theme.radius }]}>
              <Text style={[styles.name, { color: theme.ink }]}>{item.name || t('reader')}</Text>
              <Pressable
                onPress={() => {
                  if (token) social.unblock(item.id, token).then(() => setItems((l) => (l ?? []).filter((x) => x.id !== item.id)), () => {});
                }}
                hitSlop={8}
                accessibilityRole="button"
              >
                <Text style={[styles.link, { color: theme.primary }]}>{t('unblock')}</Text>
              </Pressable>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { textAlign: 'center', marginTop: 40, fontFamily: FONTS.body, fontSize: 16 },
  row: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, padding: 14 },
  name: { flex: 1, fontFamily: FONTS.bodyMedium, fontSize: 16 },
  link: { fontFamily: FONTS.bodyBold, fontSize: 15 },
});
