import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { errorText, Row } from '@/components/form-ui';
import { ScreenHeader } from '@/components/screen-header';
import { useAuth } from '@/lib/auth';
import { entriesApi, type SentEntry } from '@/lib/contributions';
import { feedbackApi, type SentFeedback } from '@/lib/feedback';
import { formatDate, type StringKey } from '@/lib/i18n';
import { useSettings } from '@/lib/settings';
import { FONTS } from '@/lib/themes';

/** One sent form, whichever it was. */
type Sent = { id: string; title: string; kind: string; date: string; name?: string; email?: string; phone?: string; file?: string | null; text?: string | null };

/** Everything this reader has sent: entries for an issue, entries on a topic, and feedback, with what was written in each form. */
export default function MySubmissionsScreen() {
  const { theme, t, lang } = useSettings();
  const { token } = useAuth();
  const insets = useSafeAreaInsets();
  const [entries, setEntries] = useState<SentEntry[] | null>(null);
  const [feedback, setFeedback] = useState<SentFeedback[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    Promise.all([entriesApi.mine(token), feedbackApi.mine(token)]).then(
      ([e, f]) => {
        setFeedback(f.data);
        setEntries(e.data);
      },
      (e: unknown) => setError(errorText(e, t)),
    );
  }, [token, t]);

  if (!token) return <Redirect href="/login" />;

  const fromEntry = (e: SentEntry): Sent => ({
    id: e.reg_no,
    title: (lang === 'hi' ? e.topic_hi : e.topic_en) ?? (lang === 'hi' ? e.period_hi : e.period_en),
    kind: t(e.kind),
    date: e.submitted_at,
    name: e.name,
    email: e.email,
    phone: e.phone,
    file: e.file_name,
    text: e.body,
  });
  const onTopic = (e: SentEntry) => e.section === 'topic';
  const groups: { key: StringKey; items: Sent[] }[] = [
    { key: 'byIssue', items: (entries ?? []).filter((e) => !onTopic(e)).map(fromEntry) },
    { key: 'byTopic', items: (entries ?? []).filter(onTopic).map(fromEntry) },
    {
      key: 'feedbackTitle',
      items: feedback.map((f) => ({
        id: f.ref_no,
        title: lang === 'hi' ? f.issue_hi : f.issue_en,
        kind: t('feedback'),
        date: f.submitted_at,
        name: f.name,
        email: f.email,
        phone: f.phone,
        text: f.message,
      })),
    },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScreenHeader title={t('mySubmissions')} />
      {error ? (
        <Text style={[styles.message, { color: theme.muted }]}>{error}</Text>
      ) : !entries ? (
        <ActivityIndicator color={theme.primary} style={{ marginTop: 40 }} />
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24, maxWidth: 680, width: '100%', alignSelf: 'center' }}>
          {groups.map((g) => (
            <View key={g.key} style={{ marginBottom: 22 }}>
              <View style={styles.head}>
                <Text style={[styles.section, { color: theme.ink }]}>{t(g.key)}</Text>
                <Text style={[styles.count, { color: theme.primary, borderColor: theme.line, backgroundColor: theme.surface }]}>{g.items.length}</Text>
              </View>
              {!g.items.length && <Text style={[styles.meta, { color: theme.muted }]}>{t('nothingSent')}</Text>}
              {g.items.map((s) => {
                const shown = open === s.id;
                return (
                  <Pressable
                    key={s.id}
                    onPress={() => setOpen(shown ? null : s.id)}
                    style={[styles.card, { backgroundColor: theme.surface, borderColor: shown ? theme.primary : theme.line, borderRadius: theme.radius }]}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: shown }}
                  >
                    <Text style={[styles.reg, { color: theme.primary }]}>{s.id}</Text>
                    <Text style={[styles.title, { color: theme.ink }]}>{s.title}</Text>
                    <Text style={[styles.meta, { color: theme.muted }]}>
                      {s.kind} · {t('submittedOn')}: {formatDate(s.date, lang)}
                    </Text>
                    {shown && (
                      <View style={{ marginTop: 8 }}>
                        {!!s.name && <Row theme={theme} label={t('fullName')} value={s.name} />}
                        {!!s.phone && <Row theme={theme} label={t('mobileNumber')} value={s.phone} />}
                        {!!s.email && <Row theme={theme} label={t('email')} value={s.email} />}
                        {!!s.file && <Row theme={theme} label={t('attachedFile')} value={s.file} />}
                        {!!s.text && (
                          <Text selectable style={[styles.text, { color: theme.ink }]}>
                            {s.text}
                          </Text>
                        )}
                      </View>
                    )}
                    <Text style={[styles.link, { color: theme.primary }]}>{t(shown ? 'hideDetails' : 'viewDetails')}</Text>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  message: { textAlign: 'center', marginTop: 40, paddingHorizontal: 20, fontFamily: FONTS.body, fontSize: 16 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  section: { fontFamily: FONTS.bodyBold, fontSize: 18, lineHeight: 28, flexShrink: 1 },
  count: { fontFamily: FONTS.bodyBold, fontSize: 13, lineHeight: 20, borderWidth: 1, borderRadius: 999, paddingHorizontal: 9, overflow: 'hidden' },
  card: { borderWidth: 1, padding: 14, marginBottom: 10 },
  reg: { fontFamily: FONTS.bodyBold, fontSize: 15, letterSpacing: 0.5 },
  title: { fontFamily: FONTS.bodyBold, fontSize: 17, lineHeight: 25, marginTop: 2 },
  meta: { fontFamily: FONTS.body, fontSize: 14.5, lineHeight: 21 },
  text: { fontFamily: FONTS.body, fontSize: 16, lineHeight: 25, marginTop: 12 },
  link: { fontFamily: FONTS.bodyBold, fontSize: 14.5, marginTop: 8 },
});
