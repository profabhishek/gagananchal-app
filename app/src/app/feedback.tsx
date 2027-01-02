import { Image } from 'expo-image';
import { Redirect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, errorText, Field, fieldErrors, formStyles, inputStyle, Row, type Errors } from '@/components/form-ui';
import { CheckIcon, ChevronDown } from '@/components/icons';
import { ScreenHeader } from '@/components/screen-header';
import { SelectSheet } from '@/components/select-sheet';
import { useAuth } from '@/lib/auth';
import { COUNTRIES } from '@/lib/countries';
import { FEEDBACK_MAX, feedbackApi, type FeedbackIssue, type SentFeedback } from '@/lib/feedback';
import { checkMobile, EMAIL_RE } from '@/lib/form-api';
import { ApiError } from '@/lib/http';
import { countryByIso, splitPhone } from '@/lib/phone';
import { useSettings } from '@/lib/settings';
import { FONTS } from '@/lib/themes';

const COUNTRY_OPTIONS = COUNTRIES.map((c) => ({ value: c.iso, label: c.name, hint: `+${c.code}` }));

/** Apple does not allow asking for personal details that a feature does not need, so the number is optional on iPhone. */
const PHONE_REQUIRED = Platform.OS !== 'ios';

/** Feedback and suggestions on one of the last three issues. Name, number and e-mail address come from the login. */
export default function FeedbackScreen() {
  const { theme, t, lang } = useSettings();
  const { token, user, refresh: refreshUser } = useAuth();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const own = useMemo(() => splitPhone(user?.phone), [user?.phone]);
  const verified = user?.email ?? '';

  const [issues, setIssues] = useState<FeedbackIssue[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [issueId, setIssueId] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [name, setName] = useState(user?.name ?? '');
  const [iso, setIso] = useState(own.iso);
  const [phone, setPhone] = useState(own.number);
  const [typedEmail, setTypedEmail] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [sheet, setSheet] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<SentFeedback | null>(null);

  const load = useCallback(
    () =>
      feedbackApi.issues().then(
        (r) => {
          setIssues(r.data);
          setLoadError(null);
        },
        (e: unknown) => setLoadError(errorText(e, t)),
      ),
    [t],
  );
  useEffect(() => {
    load();
  }, [load]);

  if (!token) return <Redirect href="/login" />;

  const country = countryByIso(iso);
  const clear = (k: string) => setErrors((e) => (e[k] ? Object.fromEntries(Object.entries(e).filter(([key]) => key !== k)) : e));
  const toTop = () => scrollRef.current?.scrollTo({ y: 0, animated: true });

  const send = async () => {
    const e: Errors = {};
    if (!issues?.some((i) => i.id === issueId)) e.issue_id = t('choosePeriod');
    if (message.trim().length < 3) e.message = t('enterFeedback');
    if (name.trim().length < 2) e.name = t('enterName');
    if ((PHONE_REQUIRED || phone.trim()) && !checkMobile(country, phone)) e.phone = t(iso === 'IN' ? 'invalidMobile' : 'mobileLength');
    if (!verified && !EMAIL_RE.test(typedEmail.trim())) e.email = t('invalidEmail');
    setErrors(e);
    if (Object.keys(e).length || !issueId) {
      toTop();
      return;
    }
    setBusy(true);
    try {
      const res = await feedbackApi.send(
        { issue_id: issueId, message: message.trim(), name: name.trim(), country: iso, phone: phone.trim(), email: verified || typedEmail.trim() },
        token,
      );
      setSent(res.feedback);
      refreshUser(); // the profile now has this name and number
    } catch (err) {
      if (err instanceof ApiError && err.code === 'closed') load(); // a new issue came out meanwhile
      setErrors(fieldErrors(err, t));
    } finally {
      setBusy(false);
      toTop();
    }
  };

  const page = [styles.page, { paddingBottom: insets.bottom + 40 }];

  if (sent) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg }}>
        <ScreenHeader title={t('feedbackTitle')} />
        <ScrollView contentContainerStyle={page}>
          <Card theme={theme}>
            <View style={{ alignItems: 'center' }}>
              <View style={[formStyles.tick, { backgroundColor: '#1E7B4A' }]}>
                <CheckIcon size={30} color="#fff" />
              </View>
              <Text style={[formStyles.h2, { color: theme.ink, textAlign: 'center' }]}>{t('feedbackSent')}</Text>
            </View>
            <Row theme={theme} label={t('reference')} value={sent.ref_no} />
            <Row theme={theme} label={t('issue')} value={lang === 'hi' ? sent.issue_hi : sent.issue_en} />
          </Card>
        </ScrollView>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: theme.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenHeader title={t('feedbackTitle')} />
      <ScrollView ref={scrollRef} contentContainerStyle={page} keyboardShouldPersistTaps="handled">
        <Text style={[styles.heading, { color: theme.ink }]}>{t('feedbackHeading')}</Text>
        <Text style={[formStyles.intro, { color: theme.muted }]}>{t('feedbackIntro')}</Text>
        <Card theme={theme}>
          {Object.keys(errors).length > 0 && (
            <Text style={[formStyles.alert, { color: theme.primary, borderColor: theme.primary }]}>{errors._form || t('fixErrors')}</Text>
          )}

          <Field theme={theme} label={t('feedbackIssue')} required error={errors.issue_id}>
            {loadError ? (
              <Pressable
                onPress={() => {
                  setLoadError(null);
                  load();
                }}
                accessibilityRole="button"
              >
                <Text style={[formStyles.small, { color: theme.muted }]}>{loadError}</Text>
                <Text style={[formStyles.link, { color: theme.primary, marginTop: 6 }]}>{t('retry')}</Text>
              </Pressable>
            ) : !issues ? (
              <ActivityIndicator color={theme.primary} style={{ alignSelf: 'flex-start', margin: 10 }} />
            ) : !issues.length ? (
              <Text style={[formStyles.small, { color: theme.muted }]}>{t('noFeedbackIssues')}</Text>
            ) : (
              issues.map((i) => {
                const active = issueId === i.id;
                return (
                  <Pressable
                    key={i.id}
                    onPress={() => {
                      setIssueId(i.id);
                      clear('issue_id');
                    }}
                    style={[styles.issue, { borderColor: active ? theme.primary : theme.line, backgroundColor: theme.bg }]}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: active }}
                  >
                    {i.cover ? (
                      <Image source={{ uri: i.cover }} style={styles.cover} contentFit="cover" cachePolicy="disk" />
                    ) : (
                      <View style={[styles.cover, { backgroundColor: theme.line }]} />
                    )}
                    <Text style={[formStyles.inputText, { color: theme.ink, flex: 1, fontFamily: active ? FONTS.bodyBold : FONTS.body }]}>{lang === 'hi' ? i.title_hi : i.title_en}</Text>
                    <View style={[styles.radio, { borderColor: active ? theme.primary : theme.muted }]}>{active && <View style={[styles.dot, { backgroundColor: theme.primary }]} />}</View>
                  </Pressable>
                );
              })
            )}
          </Field>

          <Field theme={theme} label={t('feedbackText')} required error={errors.message}>
            <TextInput
              value={message}
              onChangeText={(v) => {
                setMessage(v);
                clear('message');
              }}
              multiline
              maxLength={FEEDBACK_MAX}
              textAlignVertical="top"
              style={[inputStyle(theme, !!errors.message), { minHeight: 160, maxHeight: 360, paddingTop: 10, lineHeight: 26 }]}
              accessibilityLabel={t('feedbackText')}
            />
          </Field>

          <Field theme={theme} label={t('fullName')} required error={errors.name}>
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

          <Field theme={theme} label={t('mobileWithCode')} required={PHONE_REQUIRED} error={errors.phone} hint={t('mobileFormHint')}>
            <View style={formStyles.mobileRow}>
              <Pressable
                onPress={() => setSheet(true)}
                style={[formStyles.select, formStyles.codeBtn, { borderColor: theme.line, backgroundColor: theme.bg }]}
                accessibilityRole="button"
                accessibilityLabel={`${t('country')}: ${country?.name}`}
              >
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

          <Field theme={theme} label={t('email')} required error={errors.email} hint={verified ? t('loginAddress') : undefined}>
            {verified ? (
              <View style={[formStyles.verified, { borderColor: theme.line, backgroundColor: theme.bg }]}>
                <Text style={[formStyles.inputText, { color: theme.ink, flex: 1 }]} numberOfLines={1}>
                  {verified}
                </Text>
                <CheckIcon color="#1E7B4A" />
              </View>
            ) : (
              <TextInput
                value={typedEmail}
                onChangeText={(v) => {
                  setTypedEmail(v.trim());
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
            )}
          </Field>

          <Button theme={theme} label={busy ? t('submitting') : t('submit')} onPress={send} busy={busy} disabled={!issues?.length} />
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
  page: { padding: 16, maxWidth: 680, width: '100%', alignSelf: 'center' },
  heading: { fontFamily: FONTS.bodyBold, fontSize: 20, lineHeight: 30, textAlign: 'center', marginTop: 4, marginBottom: 4 },
  issue: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 10, padding: 10, marginBottom: 8 },
  cover: { width: 40, height: 52, borderRadius: 4 },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
