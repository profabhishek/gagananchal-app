import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BrandBar } from '@/components/brand-bar';
import { ChevronRight, FormIcon, PenIcon } from '@/components/icons';
import { useAuth } from '@/lib/auth';
import { useEntries } from '@/lib/contributions';
import { formatDate } from '@/lib/i18n';
import { useSettings } from '@/lib/settings';
import { FONTS } from '@/lib/themes';

/** Submit tab: send an article or poem for an open period, or fill in the Hindi scholars' form. */
export default function SubmitTab() {
  const { theme, t, lang } = useSettings();
  const { token } = useAuth();
  const { open, config, refresh } = useEntries();
  const [refreshing, setRefreshing] = useState(false);
  const isOpen = open.length > 0;
  const card = { backgroundColor: theme.surface, borderColor: theme.line, borderRadius: theme.radius + 2 };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <BrandBar>
        <Text style={[styles.title, { color: theme.primary, fontFamily: theme.titleFont }]} numberOfLines={1}>
          {t('tabForm')}
        </Text>
      </BrandBar>
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 32, gap: 16, maxWidth: 680, width: '100%', alignSelf: 'center' }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await refresh();
              setRefreshing(false);
            }}
            tintColor={theme.primary}
            colors={[theme.primary]}
          />
        }
      >
        <View style={[styles.card, card]}>
          <View style={styles.head}>
            <PenIcon color={theme.primary} size={28} />
            <Text style={[styles.h2, { color: theme.ink }]}>{t('entryTitle')}</Text>
          </View>
          <Text style={[styles.body, { color: theme.muted }]}>{t('entryIntro')}</Text>
          {isOpen ? (
            open.map((p) => (
              <View key={p.key} style={[styles.period, { borderColor: theme.accent }]}>
                <Text style={[styles.openText, { color: '#1E7B4A' }]}>{t('entriesOpen')}</Text>
                <Text style={[styles.periodText, { color: theme.ink }]}>{lang === 'hi' ? p.label_hi : p.label_en}</Text>
                {!!p.last_date && (
                  <Text style={[styles.body, { color: theme.muted }]}>
                    {t('lastDate')} {formatDate(p.last_date, lang)}
                  </Text>
                )}
              </View>
            ))
          ) : (
            <Text style={[styles.closed, { color: theme.ink, borderColor: theme.line }]}>{config ? t('entriesClosed') : t('noInternet')}</Text>
          )}
          <Pressable
            onPress={() => router.push(token ? '/contribute' : '/login')}
            disabled={!isOpen}
            style={[styles.btn, { backgroundColor: theme.primary, opacity: isOpen ? 1 : 0.45 }]}
            accessibilityRole="button"
            accessibilityState={{ disabled: !isOpen }}
          >
            <Text style={[styles.btnText, { color: theme.onPrimary }]}>{t(token || !isOpen ? 'writeEntry' : 'loginToSend')}</Text>
          </Pressable>
          {!!token && (
            <Pressable onPress={() => router.push('/my-entries')} hitSlop={8} style={{ alignSelf: 'center', marginTop: 14 }} accessibilityRole="button">
              <Text style={[styles.link, { color: theme.primary }]}>{t('myEntries')}</Text>
            </Pressable>
          )}
        </View>

        <Pressable onPress={() => router.push('/scholar-form')} style={[styles.card, styles.row, card]} accessibilityRole="button">
          <FormIcon color={theme.primary} size={28} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.h2, { color: theme.ink }]}>{t('formTitle')}</Text>
            <Text style={[styles.body, { color: theme.muted }]}>{t('scholarIntro')}</Text>
          </View>
          <ChevronRight color={theme.muted} />
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 26, lineHeight: 42, textAlign: 'center' },
  card: { borderWidth: 1, padding: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 6 },
  h2: { fontFamily: FONTS.bodyBold, fontSize: 19, lineHeight: 27, flexShrink: 1 },
  body: { fontFamily: FONTS.body, fontSize: 15, lineHeight: 22 },
  period: { borderLeftWidth: 4, paddingLeft: 12, marginTop: 14 },
  openText: { fontFamily: FONTS.bodyBold, fontSize: 13.5 },
  periodText: { fontFamily: FONTS.bodyBold, fontSize: 20, lineHeight: 29 },
  closed: { fontFamily: FONTS.bodyMedium, fontSize: 15, lineHeight: 22, borderTopWidth: 1, paddingTop: 12, marginTop: 14 },
  btn: { height: 50, borderRadius: 999, alignItems: 'center', justifyContent: 'center', marginTop: 16 },
  btnText: { fontFamily: FONTS.bodyBold, fontSize: 16.5 },
  link: { fontFamily: FONTS.bodyBold, fontSize: 15 },
});
