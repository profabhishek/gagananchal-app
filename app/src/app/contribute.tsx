import * as DocumentPicker from 'expo-document-picker';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState, type ComponentRef } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, Card, Field, fieldErrors, formStyles, inputStyle, Row, type Errors } from '@/components/form-ui';
import { AttachIcon, CalendarIcon, CheckIcon, ChevronDown, CloseIcon, TopicIcon } from '@/components/icons';
import { ScreenHeader } from '@/components/screen-header';
import { SelectSheet } from '@/components/select-sheet';
import { useAuth } from '@/lib/auth';
import { entriesApi, useEntries, type SentEntry } from '@/lib/contributions';
import { COUNTRIES } from '@/lib/countries';
import { checkMobile, EMAIL_RE, humanBytes, type PickedFile } from '@/lib/form-api';
import { ApiError } from '@/lib/http';
import { formatDate } from '@/lib/i18n';
import { countryByIso, splitPhone } from '@/lib/phone';
import { useSettings } from '@/lib/settings';
import { FONTS } from '@/lib/themes';

const MIME: Record<string, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
};
const COUNTRY_OPTIONS = COUNTRIES.map((c) => ({ value: c.iso, label: c.name, hint: `+${c.code}` }));

type Section = 'period' | 'topic';

/** Sends an article or poem, either for a two-month issue (by months) or on a topic (no months). */
export default function ContributeScreen() {
  const { theme, t, lang } = useSettings();
  const { token, user, refresh: refreshUser } = useAuth();
  const { config, periods: openPeriods, topics, isOpen, refresh } = useEntries();
  const params = useLocalSearchParams<{ section?: string; topic?: string }>();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const own = useMemo(() => splitPhone(user?.phone), [user?.phone]);

  const [section, setSection] = useState<Section>(params.section === 'topic' || (params.section !== 'period' && !openPeriods.length) ? 'topic' : 'period');
  // the only open choice needs no tap
  const [period, setPeriod] = useState(openPeriods.length === 1 ? openPeriods[0].key : '');
  const [topic, setTopic] = useState<number | null>(Number(params.topic) || (topics.length === 1 ? topics[0].id : null));
  const [kind, setKind] = useState<'article' | 'poem'>('article');
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [iso, setIso] = useState(own.iso);
  const [phone, setPhone] = useState(own.number);
  const [text, setText] = useState('');
  const [file, setFile] = useState<PickedFile | null>(null);
  const [original, setOriginal] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [sheet, setSheet] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<SentEntry | null>(null);

  if (!token) return <Redirect href="/login" />;

  // the two periods just over, the current one and the next few; only open ones can be chosen
  const all = config?.periods ?? [];
  const current = Math.max(0, all.findIndex((p) => p.state !== 'past'));
  const lastOpen = all.reduce((n, p, i) => (p.state === 'open' ? i : n), 0);
  const periods = all.slice(Math.max(0, current - 2), Math.max(current + 2, lastOpen + 1) + 1);
  const country = countryByIso(iso);
  const maxBytes = config?.max_file_bytes ?? 10485760;
  const extensions = config?.extensions ?? Object.keys(MIME);
  const maxText = config?.max_text ?? 50000;
  const clear = (k: string) => setErrors((e) => (e[k] ? Object.fromEntries(Object.entries(e).filter(([key]) => key !== k)) : e));
  const toTop = () => scrollRef.current?.scrollTo({ y: 0, animated: true });

  const pick = async () => {
    clear('file');
    const res = await DocumentPicker.getDocumentAsync({ type: extensions.map((e) => MIME[e]).filter(Boolean), copyToCacheDirectory: true, multiple: false });
    const a = res.canceled ? undefined : res.assets?.[0];
    if (!a) return;
    const ext = (a.name.split('.').pop() ?? '').toLowerCase();
    if (!extensions.includes(ext)) {
      setErrors((e) => ({ ...e, file: t('entryFileType') }));
    } else if (a.size && a.size > maxBytes) {
      setErrors((e) => ({ ...e, file: `${t('fileTooBig')} ${humanBytes(maxBytes)}` }));
    } else {
      setFile({ uri: a.uri, name: a.name, size: a.size ?? 0, mimeType: MIME[ext] ?? 'application/octet-stream', webFile: a.file });
    }
  };

  const send = async () => {
    const e: Errors = {};
    if (section === 'period' && !openPeriods.some((p) => p.key === period)) e.period = t('choosePeriod');
    if (section === 'topic' && !topics.some((x) => x.id === topic)) e.topic = t('chooseTopic');
    if (name.trim().length < 2) e.name = t('enterName');
    if (!EMAIL_RE.test(email.trim())) e.email = t('invalidEmail');
    if (!checkMobile(country, phone)) e.phone = t(iso === 'IN' ? 'invalidMobile' : 'mobileLength');
    if (!text.trim() && !file) e.body = t('textOrFile');
    if (!original) e.original = t('confirmOriginal');
    setErrors(e);
    if (Object.keys(e).length) {
      toTop();
      return;
    }
    setBusy(true);
    try {
      const res = await entriesApi.send(
        { ...(section === 'period' ? { period } : { topic_id: String(topic) }), kind, name: name.trim(), email: email.trim(), country: iso, phone: phone.trim(), body: text.trim(), original: '1' },
        file,
        token,
      );
      setSent(res.entry);
      refreshUser();
      toTop();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'closed') refresh();
      setErrors(fieldErrors(err, t));
      toTop();
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg }}>
        <ScreenHeader title={t('entryTitle')} />
        <ScrollView ref={scrollRef} contentContainerStyle={styles.page}>
          <Card theme={theme}>
            <View style={{ alignItems: 'center' }}>
              <View style={[formStyles.tick, { backgroundColor: '#1E7B4A' }]}>
                <CheckIcon size={30} color="#fff" />
              </View>
              <Text style={[formStyles.h2, { color: theme.ink, textAlign: 'center' }]}>{t('entrySent')}</Text>
              <Text style={[formStyles.small, { color: theme.muted, textAlign: 'center' }]}>{t('keepRegId')}</Text>
              <View style={[formStyles.regBox, { borderColor: theme.primary }]}>
                <Text style={[formStyles.small, { color: theme.muted }]}>{t('stepDone')}</Text>
                <Text selectable style={[formStyles.regNo, { color: theme.primary }]}>
                  {sent.reg_no}
                </Text>
              </View>
            </View>
            {sent.topic_hi ? (
              <Row theme={theme} label={t('topic')} value={(lang === 'hi' ? sent.topic_hi : sent.topic_en) ?? ''} />
            ) : (
              <Row theme={theme} label={t('period')} value={lang === 'hi' ? sent.period_hi : sent.period_en} />
            )}
            <Button theme={theme} label={t('share')} onPress={() => Share.share({ message: `Gagananchal – ICCR\n${t('stepDone')}: ${sent.reg_no}` }).catch(() => {})} />
            <Pressable
              onPress={() => {
                setSent(null);
                setText('');
                setFile(null);
                setOriginal(false);
              }}
              style={{ alignSelf: 'center', marginTop: 16 }}
              hitSlop={8}
              accessibilityRole="button"
            >
              <Text style={[formStyles.link, { color: theme.primary }]}>{t('sendAnother')}</Text>
            </Pressable>
          </Card>
        </ScrollView>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: theme.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenHeader title={t('entryTitle')} />
      <ScrollView ref={scrollRef} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        <Card theme={theme}>
          {Object.keys(errors).length > 0 && (
            <Text style={[formStyles.alert, { color: theme.primary, borderColor: theme.primary }]}>{errors._form || t('fixErrors')}</Text>
          )}

          <View style={[styles.tabs, { backgroundColor: theme.bg, borderColor: theme.line }]} accessibilityRole="tablist">
            {(['period', 'topic'] as const).map((k) => {
              const active = section === k;
              const Icon = k === 'period' ? CalendarIcon : TopicIcon;
              return (
                <Pressable
                  key={k}
                  onPress={() => {
                    setSection(k);
                    setErrors({});
                  }}
                  style={[styles.tab, active && { backgroundColor: theme.primary }]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                >
                  <Icon size={19} color={active ? theme.onPrimary : theme.muted} />
                  <Text style={[styles.tabText, { color: active ? theme.onPrimary : theme.ink }]}>{t(k === 'period' ? 'byIssue' : 'byTopic')}</Text>
                </Pressable>
              );
            })}
          </View>

          {section === 'period' ? (
            <Field theme={theme} label={t('period')} required error={errors.period} hint={openPeriods.length ? t('byIssueHint') : t('notOpenNow')}>
              <View style={styles.wrap}>
                {periods.map((p) => {
                  const active = p.key === period;
                  const can = openPeriods.some((o) => o.key === p.key);
                  return (
                    <Pressable
                      key={p.key}
                      disabled={!can}
                      onPress={() => {
                        setPeriod(p.key);
                        clear('period');
                      }}
                      style={[styles.chip, { borderColor: active ? theme.primary : theme.line, backgroundColor: active ? theme.primary : theme.bg, opacity: can ? 1 : 0.45 }]}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: active, disabled: !can }}
                    >
                      <Text style={[styles.chipText, { color: active ? theme.onPrimary : theme.ink, textDecorationLine: p.state === 'past' ? 'line-through' : 'none' }]}>
                        {lang === 'hi' ? p.label_hi : p.label_en}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </Field>
          ) : (
            <Field theme={theme} label={t('topic')} required error={errors.topic} hint={topics.length ? undefined : t('notOpenNow')}>
              {topics.map((x) => {
                const active = topic === x.id;
                return (
                  <Pressable
                    key={x.id}
                    onPress={() => {
                      setTopic(x.id);
                      clear('topic');
                    }}
                    style={[styles.topic, { borderColor: active ? theme.primary : theme.line, backgroundColor: theme.bg }]}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: active }}
                  >
                    <View style={[styles.radio, { borderColor: active ? theme.primary : theme.muted }]}>{active && <View style={[styles.dot, { backgroundColor: theme.primary }]} />}</View>
                    <View style={{ flex: 1 }}>
                      <Text style={[formStyles.inputText, { color: theme.ink, fontFamily: active ? FONTS.bodyBold : FONTS.body }]}>{lang === 'hi' ? x.hi : x.en}</Text>
                      {!!x.last_date && (
                        <Text style={[formStyles.small, { color: theme.muted }]}>
                          {t('lastDate')} {formatDate(x.last_date, lang)}
                        </Text>
                      )}
                    </View>
                  </Pressable>
                );
              })}
            </Field>
          )}

          <Field theme={theme} label={t('entryKind')} required>
            <View style={styles.wrap}>
              {(['article', 'poem'] as const).map((k) => (
                <Pressable
                  key={k}
                  onPress={() => setKind(k)}
                  style={[styles.chip, { borderColor: kind === k ? theme.primary : theme.line, backgroundColor: kind === k ? theme.primary : theme.bg }]}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: kind === k }}
                >
                  <Text style={[styles.chipText, { color: kind === k ? theme.onPrimary : theme.ink }]}>{t(k)}</Text>
                </Pressable>
              ))}
            </View>
          </Field>

          <Field theme={theme} label={t('fullName')} required error={errors.name} hint={t('entryNameHint')}>
            <TextInput
              value={name}
              onChangeText={(v) => {
                setName(v);
                clear('name');
              }}
              maxLength={100}
              autoComplete="name"
              style={inputStyle(theme, !!errors.name)}
              accessibilityLabel={t('fullName')}
            />
          </Field>

          <Field theme={theme} label={t('mobileWithCode')} required error={errors.phone} hint={t('mobileFormHint')}>
            <View style={formStyles.mobileRow}>
              <Pressable onPress={() => setSheet(true)} style={[formStyles.select, formStyles.codeBtn, { borderColor: theme.line, backgroundColor: theme.bg }]} accessibilityRole="button" accessibilityLabel={`${t('country')}: ${country?.name}`}>
                <Text style={[formStyles.inputText, { color: theme.ink }]} numberOfLines={1}>
                  {iso} +{country?.code}
                </Text>
                <ChevronDown color={theme.muted} />
              </Pressable>
              <TextInput
                value={phone}
                onChangeText={(v) => {
                  setPhone(v.replace(/[^\d\s+\-()]/g, '').slice(0, 18));
                  clear('phone');
                }}
                keyboardType="phone-pad"
                autoComplete="tel-national"
                maxLength={18}
                style={[inputStyle(theme, !!errors.phone), { flex: 1, minWidth: 0 }]}
                accessibilityLabel={t('mobileNumber')}
              />
            </View>
          </Field>

          <Field theme={theme} label={t('email')} required error={errors.email}>
            <TextInput
              value={email}
              onChangeText={(v) => {
                setEmail(v.trim());
                clear('email');
              }}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              maxLength={190}
              style={inputStyle(theme, !!errors.email)}
              accessibilityLabel={t('email')}
            />
          </Field>

          <Field theme={theme} label={t(kind === 'poem' ? 'poemText' : 'articleText')} error={errors.body} hint={t('textOrFileHint')}>
            <TextInput
              value={text}
              onChangeText={(v) => {
                setText(v);
                clear('body');
              }}
              multiline
              maxLength={maxText}
              textAlignVertical="top"
              style={[inputStyle(theme, !!errors.body), { minHeight: 220, maxHeight: 420, paddingTop: 10, lineHeight: 26 }]}
              accessibilityLabel={t(kind === 'poem' ? 'poemText' : 'articleText')}
            />
          </Field>

          <Field theme={theme} label={t('attachments')} error={errors.file} hint={`${t('entryFileType')} · ${t('fileMax')} ${humanBytes(maxBytes)}`}>
            {file ? (
              <View style={[formStyles.fileRow, { borderColor: theme.line, backgroundColor: theme.bg }]}>
                <Text style={[formStyles.inputText, { color: theme.ink, flex: 1 }]} numberOfLines={1}>
                  {file.name}
                </Text>
                <Text style={[formStyles.small, { color: theme.muted }]}>{humanBytes(file.size)}</Text>
                <Pressable
                  onPress={() => {
                    setFile(null);
                    clear('file');
                  }}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={t('remove')}
                >
                  <CloseIcon size={18} color={theme.muted} />
                </Pressable>
              </View>
            ) : (
              <Pressable onPress={pick} style={[formStyles.addFile, { borderColor: theme.primary }]} accessibilityRole="button">
                <AttachIcon color={theme.primary} />
                <Text style={[formStyles.link, { color: theme.primary }]}>{t('addFile')}</Text>
              </Pressable>
            )}
          </Field>

          <Pressable
            onPress={() => {
              setOriginal((v) => !v);
              clear('original');
            }}
            style={formStyles.declare}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: original }}
          >
            <View style={[formStyles.checkbox, { borderColor: errors.original ? theme.primary : theme.muted, backgroundColor: original ? theme.primary : 'transparent' }]}>
              {original && <CheckIcon size={15} color={theme.onPrimary} />}
            </View>
            <Text style={[formStyles.declareText, { color: theme.ink }]}>{t('originalWork')}</Text>
          </Pressable>
          {!!errors.original && <Text style={[formStyles.err, { color: theme.primary }]}>{errors.original}</Text>}

          <Button theme={theme} label={busy ? t('submitting') : t('submit')} onPress={send} busy={busy} disabled={!isOpen} />
        </Card>
      </ScrollView>
      <SelectSheet
        visible={sheet}
        title={t('country')}
        options={COUNTRY_OPTIONS}
        selected={iso}
        searchPlaceholder={t('searchCountry')}
        onSelect={(v) => {
          setIso(v);
          clear('phone');
        }}
        onClose={() => setSheet(false)}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 40, maxWidth: 680, width: '100%', alignSelf: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tabs: { flexDirection: 'row', gap: 4, padding: 4, borderWidth: 1, borderRadius: 14, marginBottom: 18 },
  tab: { flex: 1, minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 10, paddingHorizontal: 6 },
  tabText: { fontFamily: FONTS.bodyBold, fontSize: 15, lineHeight: 22, flexShrink: 1 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, minHeight: 38, justifyContent: 'center' },
  chipText: { fontFamily: FONTS.bodyMedium, fontSize: 14.5 },
  topic: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 10, padding: 12, marginBottom: 8 },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
