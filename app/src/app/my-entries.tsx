import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { errorText } from '@/components/form-ui';
import { ScreenHeader } from '@/components/screen-header';
import { useAuth } from '@/lib/auth';
import { entriesApi, type SentEntry } from '@/lib/contributions';
import { formatDate } from '@/lib/i18n';
import { useSettings } from '@/lib/settings';
import { FONTS } from '@/lib/themes';

/** Articles and poems this reader has sent, with their Registration IDs. */
export default function MyEntriesScreen() {
  const { theme, t, lang } = useSettings();
  const { token } = useAuth();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<SentEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    entriesApi.mine(token).then(
      (r) => setItems(r.data),
      (e: unknown) => setError(errorText(e, t)),
    );
  }, [token, t]);

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScreenHeader title={t('myEntries')} />
      {!items && !error ? (
        <ActivityIndicator color={theme.primary} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={items ?? []}
          keyExtractor={(e) => e.reg_no}
          contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24, gap: 12 }}
          ListEmptyComponent={<Text style={[styles.empty, { color: theme.muted }]}>{error ?? t('noEntries')}</Text>}
          renderItem={({ item: e }) => (
            <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.line, borderRadius: theme.radius }]}>
              <Text selectable style={[styles.reg, { color: theme.primary }]}>
                {e.reg_no}
              </Text>
              <Text style={[styles.topic, { color: theme.ink }]}>{(lang === 'hi' ? e.topic_hi : e.topic_en) ?? (lang === 'hi' ? e.period_hi : e.period_en)}</Text>
              <Text style={[styles.meta, { color: theme.muted }]}>
                {t(e.kind)}
                {!!e.topic_hi && ` · ${lang === 'hi' ? e.period_hi : e.period_en}`}
              </Text>
              <Text style={[styles.meta, { color: theme.muted }]}>
                {t('submittedOn')}: {formatDate(e.submitted_at, lang)}
              </Text>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { textAlign: 'center', marginTop: 40, fontFamily: FONTS.body, fontSize: 16 },
  card: { borderWidth: 1, padding: 14 },
  reg: { fontFamily: FONTS.bodyBold, fontSize: 16, letterSpacing: 0.5 },
  topic: { fontFamily: FONTS.bodyBold, fontSize: 17, lineHeight: 25, marginTop: 2 },
  meta: { fontFamily: FONTS.body, fontSize: 14.5 },
});
