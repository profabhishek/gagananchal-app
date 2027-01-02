import { router } from 'expo-router';
import { useState, type ComponentType } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BrandBar } from '@/components/brand-bar';
import { BookIcon, CalendarIcon, ChevronRight, FormIcon, PenIcon, TopicIcon } from '@/components/icons';
import { useAuth } from '@/lib/auth';
import { useEntries } from '@/lib/contributions';
import { useSettings } from '@/lib/settings';
import { FONTS } from '@/lib/themes';

const OPEN = '#1E7B4A';

/**
 * Submit tab: send an article or poem (for a two-month issue, on a topic, or in the general section), or fill in the Hindi scholars' form.
 * The admin switches each section on or off.
 */
export default function SubmitTab() {
  const { theme, t, lang } = useSettings();
  const { token } = useAuth();
  const { periods, topics, sections, words, config, refresh } = useEntries();
  const [refreshing, setRefreshing] = useState(false);
  const card = { backgroundColor: theme.surface, borderColor: theme.line, borderRadius: theme.radius + 6 };
  const go = (section: 'period' | 'topic' | 'general') => (token ? router.push({ pathname: '/contribute', params: { section } }) : router.push('/login'));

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
        {sections.entries && (
          <View style={[styles.card, card]}>
            <View style={styles.head}>
              <View style={[styles.badge, { backgroundColor: theme.primary }]}>
                <PenIcon color={theme.onPrimary} size={24} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.h2, { color: theme.ink }]}>{t('entryTitle')}</Text>
                <Text style={[styles.body, { color: theme.muted }]}>{t('entryIntro')}</Text>
              </View>
            </View>

            {config ? (
              <View style={{ gap: 10, marginTop: 14 }}>
                <Choice
                  icon={CalendarIcon}
                  title={t('byIssue')}
                  open={periods.length > 0}
                  onPress={() => go('period')}
                  lines={
                    periods.length
                      ? periods.map((p) => {
                          const topic = lang === 'hi' ? p.topic_hi : p.topic_en;
                          return (lang === 'hi' ? p.label_hi : p.label_en) + (topic ? `\n${t('topic')}: ${topic}` : '');
                        })
                      : [t('notOpenNow')]
                  }
                />
                <Choice
                  icon={TopicIcon}
                  title={t('byTopic')}
                  open={topics.length > 0}
                  onPress={() => go('topic')}
                  lines={topics.length ? topics.map((x) => (lang === 'hi' ? x.hi : x.en)) : [t('notOpenNow')]}
                />
                {sections.general && <Choice icon={BookIcon} title={t('general')} open onPress={() => go('general')} lines={[t('generalHint')]} />}
                <View style={[styles.rules, { borderColor: theme.line, borderRadius: theme.radius + 4 }]}>
                  <Text style={[styles.rulesTitle, { color: theme.ink }]}>{t('articleRules')}</Text>
                  <Text style={[styles.body, { color: theme.ink }]}>
                    {t('wordLimit')}: {t('minWords')} {words.min}, {t('maxWords')} {words.max} {t('words')}
                  </Text>
                  <Text style={[styles.body, { color: theme.ink }]}>
                    {t('font')}: {t('fontName')}
                  </Text>
                </View>
                {!periods.length && !topics.length && !sections.general && <Text style={[styles.body, { color: theme.muted }]}>{t('entriesClosed')}</Text>}
              </View>
            ) : (
              <Text style={[styles.body, { color: theme.ink, marginTop: 12 }]}>{t('noInternet')}</Text>
            )}

            {!token && (periods.length > 0 || topics.length > 0 || sections.general) && (
              <Pressable onPress={() => router.push('/login')} hitSlop={8} style={{ alignSelf: 'center', marginTop: 16 }} accessibilityRole="button">
                <Text style={[styles.link, { color: theme.primary }]}>{t('loginToSend')}</Text>
              </Pressable>
            )}
          </View>
        )}

        {sections.scholar_form && (
          <Pressable
            onPress={() => router.push('/scholar-form')}
            style={({ pressed }) => [styles.card, styles.head, card, pressed && { opacity: 0.85 }]}
            accessibilityRole="button"
          >
            <View style={[styles.badge, { backgroundColor: theme.primary }]}>
              <FormIcon color={theme.onPrimary} size={24} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.h2, { color: theme.ink }]}>{t('formTitle')}</Text>
              <Text style={[styles.body, { color: theme.muted }]}>{t('scholarIntro')}</Text>
            </View>
            <ChevronRight color={theme.muted} />
          </Pressable>
        )}

        {!sections.entries && !sections.scholar_form && <Text style={[styles.off, { color: theme.muted }]}>{t('submitOff')}</Text>}
      </ScrollView>
    </View>
  );
}

/** One of the two ways to send an entry, with what is open for it. */
function Choice({ icon: Icon, title, lines, open, onPress }: { icon: ComponentType<{ color: string; size?: number }>; title: string; lines: string[]; open: boolean; onPress: () => void }) {
  const { theme, t } = useSettings();
  return (
    <Pressable
      onPress={onPress}
      disabled={!open}
      style={({ pressed }) => [
        styles.choice,
        { backgroundColor: theme.bg, borderColor: open ? theme.accent : theme.line, borderRadius: theme.radius + 4 },
        pressed && { opacity: 0.8 },
      ]}
      accessibilityRole="button"
      accessibilityState={{ disabled: !open }}
    >
      <Icon color={open ? theme.primary : theme.muted} size={26} />
      <View style={{ flex: 1 }}>
        <View style={styles.choiceHead}>
          <Text style={[styles.choiceTitle, { color: open ? theme.ink : theme.muted }]}>{title}</Text>
          {open && <Text style={styles.openTag}>{t('open')}</Text>}
        </View>
        {lines.slice(0, 6).map((l, i) => (
          <Text key={i} style={[styles.body, { color: open ? theme.ink : theme.muted }]} numberOfLines={3}>
            {open && lines.length > 1 ? `• ${l}` : l}
          </Text>
        ))}
        {lines.length > 6 && <Text style={[styles.body, { color: theme.muted }]}>+{lines.length - 6}</Text>}
      </View>
      {open && <ChevronRight color={theme.primary} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 26, lineHeight: 42, textAlign: 'center' },
  card: { borderWidth: 1, padding: 16 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  badge: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  h2: { fontFamily: FONTS.bodyBold, fontSize: 19, lineHeight: 27 },
  body: { fontFamily: FONTS.body, fontSize: 15, lineHeight: 22 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 14, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12, minHeight: 68 },
  choiceHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, rowGap: 3 },
  choiceTitle: { flexShrink: 1, fontFamily: FONTS.bodyBold, fontSize: 17, lineHeight: 25 },
  openTag: { flexShrink: 0, fontFamily: FONTS.bodyBold, fontSize: 12, lineHeight: 18, color: '#fff', backgroundColor: OPEN, borderRadius: 999, overflow: 'hidden', paddingHorizontal: 9, paddingVertical: 1 },
  rules: { borderWidth: 1, borderStyle: 'dashed', paddingHorizontal: 14, paddingVertical: 10 },
  rulesTitle: { fontFamily: FONTS.bodyBold, fontSize: 15, lineHeight: 22 },
  link: { fontFamily: FONTS.bodyBold, fontSize: 15 },
  off: { fontFamily: FONTS.body, fontSize: 16, lineHeight: 24, textAlign: 'center', marginTop: 40, paddingHorizontal: 20 },
});
