import * as Linking from 'expo-linking';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { ChevronDown } from '@/components/icons';
import { SelectSheet } from '@/components/select-sheet';
import { useAuth } from '@/lib/auth';
import { PRIVACY_URL } from '@/lib/config';
import { useEntries } from '@/lib/contributions';
import { COUNTRIES } from '@/lib/countries';
import { checkMobile, EMAIL_RE } from '@/lib/form-api';
import { googleAvailable } from '@/lib/google-auth';
import { ApiError } from '@/lib/http';
import type { StringKey } from '@/lib/i18n';
import { countryByIso, deviceCountry } from '@/lib/phone';
import { useSettings } from '@/lib/settings';
import { FONTS, type Theme } from '@/lib/themes';

const COUNTRY_OPTIONS = COUNTRIES.map((c) => ({ value: c.iso, label: c.name, hint: `+${c.code}` }));

function errorText(e: unknown, t: (k: StringKey) => string): string {
  if (e instanceof ApiError) {
    // the technical reason helps ICCR's IT staff; readers can ignore it
    if (e.offline) return `${t('noInternet')}\n\n(${e.message})`;
    return Object.values(e.errors)[0] || e.message || t('somethingWrong');
  }
  return t('somethingWrong');
}

/**
 * Login with Google (Android), a mobile OTP or an e-mail OTP. SMS reaches only some countries
 * (India for now), so readers elsewhere enter their number and get the OTP by e-mail.
 */
export function LoginForm({ title, intro }: { title: string; intro: string }) {
  const { theme, t } = useSettings();
  const auth = useAuth();
  const smsCountries = useEntries().config?.sms_countries ?? ['IN'];
  const [method, setMethod] = useState<'phone' | 'email'>('phone');
  const [iso, setIso] = useState(deviceCountry);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [sheet, setSheet] = useState(false);
  const [otp, setOtp] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState<'google' | 'send' | 'verify' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const otpRef = useRef<ComponentRef<typeof TextInput>>(null);
  const showGoogle = googleAvailable();

  // resend countdown
  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const country = countryByIso(iso);
  const bySms = method === 'phone' && smsCountries.includes(iso);
  const mail = email.trim().toLowerCase();

  const send = async () => {
    const number = checkMobile(country, phone, true); // the reviewers' test number can be 9999999999; the OTP proves the rest
    if (method === 'phone' && !number) {
      setError(t(iso === 'IN' ? 'invalidMobile' : 'mobileLength'));
      return;
    }
    if (!bySms && !EMAIL_RE.test(mail)) {
      setError(t('invalidEmail'));
      return;
    }
    setBusy('send');
    setError(null);
    try {
      const res = bySms ? await auth.sendOtp(number ?? '', iso) : await auth.sendEmailOtp(mail);
      setSentTo(res.phone ?? res.email ?? '');
      setOtp('');
      setWait(res.resend_seconds || 60);
      setTimeout(() => otpRef.current?.focus(), 300);
    } catch (e) {
      if (e instanceof ApiError && typeof e.data.retry_after === 'number') setWait(e.data.retry_after);
      setError(errorText(e, t));
    } finally {
      setBusy(null);
    }
  };

  const verify = async (code = otp) => {
    if (!/^\d{6}$/.test(code)) {
      setError(t('invalidOtp'));
      return;
    }
    setBusy('verify');
    setError(null);
    try {
      const number = checkMobile(country, phone, true); // the reviewers' test number can be 9999999999; the OTP proves the rest
      if (bySms) await auth.verifyOtp(number ?? '', iso, code);
      else await auth.verifyEmailOtp(mail, code, method === 'phone' && number ? { phone: number, country: iso } : undefined);
    } catch (e) {
      setError(errorText(e, t));
      setBusy(null);
    }
  };

  const google = async () => {
    setBusy('google');
    setError(null);
    try {
      await auth.signInWithGoogle();
    } catch (e) {
      setError(errorText(e, t));
    } finally {
      setBusy(null);
    }
  };

  const boxStyle = { borderColor: theme.line, backgroundColor: theme.surface, borderRadius: theme.radius + 4 };

  return (
    <View>
      <Text style={[styles.h1, { color: theme.ink }]}>{title}</Text>
      <Text style={[styles.lead, { color: theme.muted }]}>{intro}</Text>

      {!sentTo ? (
        <>
          {showGoogle && (
            <>
              <Pressable
                onPress={google}
                disabled={!!busy}
                style={[styles.googleBtn, { borderColor: theme.line, backgroundColor: '#fff', opacity: busy && busy !== 'google' ? 0.5 : 1 }]}
                accessibilityRole="button"
              >
                {busy === 'google' ? <ActivityIndicator color="#444" /> : <GoogleG />}
                <Text style={styles.googleText}>{t('continueGoogle')}</Text>
              </Pressable>
              <View style={styles.orRow}>
                <View style={[styles.orLine, { backgroundColor: theme.line }]} />
                <Text style={[styles.orText, { color: theme.muted }]}>{t('or')}</Text>
                <View style={[styles.orLine, { backgroundColor: theme.line }]} />
              </View>
            </>
          )}

          <View style={[styles.segment, { borderColor: theme.line, backgroundColor: theme.surface }]}>
            {(['phone', 'email'] as const).map((m) => (
              <Pressable
                key={m}
                onPress={() => {
                  setMethod(m);
                  setError(null);
                }}
                style={[styles.segmentBtn, method === m && { backgroundColor: theme.primary }]}
                accessibilityRole="button"
                accessibilityState={{ selected: method === m }}
              >
                <Text style={[styles.segmentText, { color: method === m ? theme.onPrimary : theme.ink }]}>{t(m === 'phone' ? 'loginMobile' : 'loginEmail')}</Text>
              </Pressable>
            ))}
          </View>

          {method === 'phone' && (
            <>
              <Text style={[styles.label, { color: theme.ink }]}>{t('mobileNumber')}</Text>
              <View style={[styles.phoneBox, boxStyle]}>
                <Pressable onPress={() => setSheet(true)} style={[styles.code, { borderRightColor: theme.line }]} accessibilityRole="button" accessibilityLabel={`${t('country')}: ${country?.name}`}>
                  <Text style={[styles.prefix, { color: theme.ink }]}>
                    {iso} +{country?.code}
                  </Text>
                  <ChevronDown color={theme.muted} />
                </Pressable>
                <TextInput
                  value={phone}
                  onChangeText={(v) => {
                    setPhone(v.replace(/[^\d+ ]/g, '').slice(0, 18));
                    setError(null);
                  }}
                  placeholder={iso === 'IN' ? '98765 43210' : ''}
                  placeholderTextColor={theme.muted}
                  keyboardType="phone-pad"
                  autoComplete="tel-national"
                  textContentType="telephoneNumber"
                  maxLength={18}
                  style={[styles.input, { color: theme.ink }]}
                  onSubmitEditing={send}
                  returnKeyType="send"
                  accessibilityLabel={t('mobileNumber')}
                />
              </View>
            </>
          )}

          {!bySms && (
            <>
              <Text style={[styles.label, { color: theme.ink, marginTop: method === 'phone' ? 16 : 0 }]}>{t('email')}</Text>
              <View style={[styles.phoneBox, boxStyle]}>
                <TextInput
                  value={email}
                  onChangeText={(v) => {
                    setEmail(v.trim());
                    setError(null);
                  }}
                  placeholder="name@example.com"
                  placeholderTextColor={theme.muted}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  textContentType="emailAddress"
                  maxLength={190}
                  style={[styles.input, { color: theme.ink, letterSpacing: 0 }]}
                  onSubmitEditing={send}
                  returnKeyType="send"
                  accessibilityLabel={t('email')}
                />
              </View>
              <Text style={[styles.hint, { color: theme.muted }]}>{t(method === 'phone' ? 'foreignOtpHint' : 'emailHint')}</Text>
            </>
          )}

          {!!error && <Text style={[styles.error, { color: theme.primary }]}>{error}</Text>}
          <PrimaryButton theme={theme} label={t('sendOtp')} onPress={send} busy={busy === 'send'} disabled={!!busy || (wait > 0 && !!error)} />
        </>
      ) : (
        <>
          <Text style={[styles.label, { color: theme.ink }]}>{t('enterOtp')}</Text>
          <Text style={[styles.hint, { color: theme.muted, marginTop: 0, marginBottom: 8 }]}>
            {t('otpSentTo')} {sentTo}
            {bySms ? '' : `\n${t('checkSpam')}`}
          </Text>
          <TextInput
            ref={otpRef}
            value={otp}
            onChangeText={(v) => {
              const code = v.replace(/\D/g, '').slice(0, 6);
              setOtp(code);
              setError(null);
              if (code.length === 6) verify(code); // also when the phone fills it from the SMS
            }}
            keyboardType="number-pad"
            autoComplete={bySms ? 'sms-otp' : 'one-time-code'}
            textContentType="oneTimeCode"
            maxLength={6}
            style={[styles.otpInput, boxStyle, { color: theme.ink, borderColor: error ? theme.primary : theme.line }]}
            accessibilityLabel={t('enterOtp')}
          />
          {!!error && <Text style={[styles.error, { color: theme.primary }]}>{error}</Text>}
          <PrimaryButton theme={theme} label={t('verify')} onPress={() => verify()} busy={busy === 'verify'} disabled={!!busy} />
          <View style={styles.linkRow}>
            <Pressable onPress={send} disabled={wait > 0 || !!busy} hitSlop={8} accessibilityRole="button">
              <Text style={[styles.link, { color: wait > 0 ? theme.muted : theme.primary }]}>
                {wait > 0 ? `${t('resendIn')} ${wait} ${t('seconds')}` : t('resendOtp')}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setSentTo(null);
                setOtp('');
                setError(null);
              }}
              hitSlop={8}
              accessibilityRole="button"
            >
              <Text style={[styles.link, { color: theme.primary }]}>{t(bySms ? 'changeNumber' : 'changeEmail')}</Text>
            </Pressable>
          </View>
        </>
      )}

      <Text style={[styles.consent, { color: theme.muted }]}>
        {t('loginConsent')}{' '}
        <Text style={{ color: theme.primary, textDecorationLine: 'underline' }} onPress={() => Linking.openURL(PRIVACY_URL)}>
          {t('privacy')}
        </Text>
      </Text>

      <SelectSheet
        visible={sheet}
        title={t('country')}
        options={COUNTRY_OPTIONS}
        selected={iso}
        searchPlaceholder={t('searchCountry')}
        onSelect={(v) => {
          setIso(v);
          setError(null);
        }}
        onClose={() => setSheet(false)}
      />
    </View>
  );
}

export function PrimaryButton({ theme, label, onPress, busy, disabled }: { theme: Theme; label: string; onPress: () => void; busy?: boolean; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [styles.primaryBtn, { backgroundColor: theme.primary, opacity: disabled ? 0.55 : pressed ? 0.85 : 1 }]}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, busy: !!busy }}
    >
      {busy ? <ActivityIndicator color={theme.onPrimary} /> : <Text style={[styles.primaryText, { color: theme.onPrimary }]}>{label}</Text>}
    </Pressable>
  );
}

/** Google's "G" mark (brand guidelines: shown on a white button with this exact colouring). */
function GoogleG() {
  return (
    <Svg width={20} height={20} viewBox="0 0 48 48">
      <Path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <Path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <Path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <Path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  h1: { fontFamily: FONTS.bodyBold, fontSize: 26, marginTop: 8 },
  lead: { fontFamily: FONTS.body, fontSize: 16, marginBottom: 22 },
  label: { fontFamily: FONTS.bodyBold, fontSize: 15.5, marginBottom: 6 },
  hint: { fontFamily: FONTS.body, fontSize: 13.5, marginTop: 6 },
  error: { fontFamily: FONTS.bodyMedium, fontSize: 14.5, marginTop: 8 },
  googleBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, height: 52, borderWidth: 1, borderRadius: 999 },
  googleText: { fontFamily: FONTS.bodyBold, fontSize: 16.5, color: '#1F1F1F' },
  orRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 22 },
  orLine: { flex: 1, height: 1 },
  orText: { fontFamily: FONTS.body, fontSize: 14 },
  phoneBox: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, height: 54 },
  segment: { flexDirection: 'row', borderWidth: 1, borderRadius: 999, padding: 3, marginBottom: 18 },
  segmentBtn: { flex: 1, height: 40, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  segmentText: { fontFamily: FONTS.bodyBold, fontSize: 15 },
  code: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, height: '64%', borderRightWidth: 1 },
  prefix: { fontFamily: FONTS.bodyBold, fontSize: 16 },
  input: { flex: 1, minWidth: 0, height: '100%', fontFamily: FONTS.bodyMedium, fontSize: 18, paddingHorizontal: 12, letterSpacing: 1, paddingVertical: 0 },
  otpInput: { borderWidth: 1, height: 58, fontFamily: FONTS.bodyBold, fontSize: 26, letterSpacing: 12, textAlign: 'center', paddingVertical: 0 },
  primaryBtn: { height: 52, borderRadius: 999, alignItems: 'center', justifyContent: 'center', marginTop: 18 },
  primaryText: { fontFamily: FONTS.bodyBold, fontSize: 17 },
  linkRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
  link: { fontFamily: FONTS.bodyMedium, fontSize: 15 },
  consent: { fontFamily: FONTS.body, fontSize: 13, lineHeight: 19, marginTop: 28, textAlign: 'center' },
});
