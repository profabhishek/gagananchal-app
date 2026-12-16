import * as Linking from 'expo-linking';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { BrandBar } from '@/components/brand-bar';
import { LocationIcon } from '@/components/icons';
import { useAuth } from '@/lib/auth';
import { APP_VERSION, PRIVACY_URL } from '@/lib/config';
import { googleAvailable } from '@/lib/google-auth';
import { ApiError } from '@/lib/http';
import type { StringKey } from '@/lib/i18n';
import { useLocationGate } from '@/lib/location';
import { useSettings } from '@/lib/settings';
import { FONTS, type Theme } from '@/lib/themes';

/** Android only: log in (Google or mobile OTP), then allow location. Shown until both are done. */
export default function WelcomeScreen() {
  const { theme } = useSettings();
  const { token } = useAuth();
  const insets = useSafeAreaInsets();

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: theme.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <BrandBar>
        <Text style={[styles.brand, { color: theme.primary, fontFamily: theme.titleFont }]}>गगनांचल</Text>
      </BrandBar>
      <ScrollView
        contentContainerStyle={{ padding: 22, paddingBottom: insets.bottom + 30, maxWidth: 520, width: '100%', alignSelf: 'center' }}
        keyboardShouldPersistTaps="handled"
      >
        {token ? <LocationStep /> : <LoginStep />}
        <Text style={[styles.consent, { color: theme.muted, marginTop: 18 }]}>v{APP_VERSION}</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function errorText(e: unknown, t: (k: StringKey) => string): string {
  if (e instanceof ApiError) {
    // the technical reason helps ICCR's IT staff; readers can ignore it
    if (e.offline) return `${t('noInternet')}\n\n(${e.message})`;
    return Object.values(e.errors)[0] || e.message || t('somethingWrong');
  }
  return t('somethingWrong');
}

function LoginStep() {
  const { theme, t } = useSettings();
  const auth = useAuth();
  const [phone, setPhone] = useState('');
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

  const digits = phone.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');
  const phoneOk = /^[6-9]\d{9}$/.test(digits);

  const send = async () => {
    if (!phoneOk) {
      setError(t('invalidMobile'));
      return;
    }
    setBusy('send');
    setError(null);
    try {
      const res = await auth.sendOtp(digits);
      setSentTo(res.phone);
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
      await auth.verifyOtp(digits, code);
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

  return (
    <View>
      <Text style={[styles.h1, { color: theme.ink }]}>{t('welcome')}</Text>
      <Text style={[styles.lead, { color: theme.muted }]}>{t('loginIntro')}</Text>

      {showGoogle && !sentTo && (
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

      {!sentTo ? (
        <>
          <Text style={[styles.label, { color: theme.ink }]}>{t('mobileNumber')}</Text>
          <View style={[styles.phoneBox, { borderColor: error ? theme.primary : theme.line, backgroundColor: theme.surface, borderRadius: theme.radius + 4 }]}>
            <Text style={[styles.prefix, { color: theme.ink, borderRightColor: theme.line }]}>+91</Text>
            <TextInput
              value={phone}
              onChangeText={(v) => {
                setPhone(v.replace(/[^\d ]/g, '').slice(0, 13));
                setError(null);
              }}
              placeholder="98765 43210"
              placeholderTextColor={theme.muted}
              keyboardType="phone-pad"
              autoComplete="tel-national"
              textContentType="telephoneNumber"
              maxLength={13}
              style={[styles.input, { color: theme.ink }]}
              onSubmitEditing={send}
              returnKeyType="send"
              accessibilityLabel={t('mobileNumber')}
            />
          </View>
          <Text style={[styles.hint, { color: theme.muted }]}>{t('mobileHint')}</Text>
          {!!error && <Text style={[styles.error, { color: theme.primary }]}>{error}</Text>}
          <PrimaryButton theme={theme} label={t('sendOtp')} onPress={send} busy={busy === 'send'} disabled={!!busy || (wait > 0 && !!error)} />
        </>
      ) : (
        <>
          <Text style={[styles.label, { color: theme.ink }]}>{t('enterOtp')}</Text>
          <Text style={[styles.hint, { color: theme.muted, marginTop: 0, marginBottom: 8 }]}>
            {t('otpSentTo')} {sentTo}
          </Text>
          <TextInput
            ref={otpRef}
            value={otp}
            onChangeText={(v) => {
              const code = v.replace(/\D/g, '').slice(0, 6);
              setOtp(code);
              setError(null);
              if (code.length === 6) verify(code); // also when Android fills it from the SMS
            }}
            keyboardType="number-pad"
            autoComplete="sms-otp"
            textContentType="oneTimeCode"
            maxLength={6}
            style={[styles.otpInput, { color: theme.ink, borderColor: error ? theme.primary : theme.line, backgroundColor: theme.surface, borderRadius: theme.radius + 4 }]}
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
              <Text style={[styles.link, { color: theme.primary }]}>{t('changeNumber')}</Text>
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
    </View>
  );
}

function LocationStep() {
  const { theme, t } = useSettings();
  const { status, request, openSettings, turnOnServices } = useLocationGate();
  const { logout } = useAuth();
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<void> | void) => {
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ alignItems: 'center' }}>
      <View style={[styles.locIcon, { backgroundColor: theme.surface, borderColor: theme.line }]}>
        <LocationIcon color={theme.primary} size={56} />
      </View>
      <Text style={[styles.h1, { color: theme.ink, textAlign: 'center' }]}>{t('locationTitle')}</Text>
      <Text style={[styles.body, { color: theme.ink }]}>{t('locationWhy')}</Text>
      <Text style={[styles.body, { color: theme.muted }]}>{t('locationWhat')}</Text>

      {status === 'blocked' && <Text style={[styles.notice, { color: theme.primary, borderColor: theme.line, backgroundColor: theme.surface }]}>{t('locationBlocked')}</Text>}
      {status === 'services_off' && <Text style={[styles.notice, { color: theme.primary, borderColor: theme.line, backgroundColor: theme.surface }]}>{t('locationOff')}</Text>}

      <View style={{ alignSelf: 'stretch' }}>
        {status === 'blocked' ? (
          <PrimaryButton theme={theme} label={t('openSettings')} onPress={openSettings} />
        ) : status === 'services_off' ? (
          <PrimaryButton theme={theme} label={t('turnOnLocation')} onPress={() => run(turnOnServices)} busy={busy} />
        ) : (
          <PrimaryButton theme={theme} label={t('allowLocation')} onPress={() => run(request)} busy={busy} />
        )}
      </View>

      <Pressable onPress={() => logout()} hitSlop={8} style={{ marginTop: 22 }} accessibilityRole="button">
        <Text style={[styles.link, { color: theme.muted }]}>{t('logoutInstead')}</Text>
      </Pressable>
    </View>
  );
}

function PrimaryButton({ theme, label, onPress, busy, disabled }: { theme: Theme; label: string; onPress: () => void; busy?: boolean; disabled?: boolean }) {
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
  brand: { fontSize: 32, lineHeight: 48, textAlign: 'center' },
  h1: { fontFamily: FONTS.bodyBold, fontSize: 26, marginTop: 8 },
  lead: { fontFamily: FONTS.body, fontSize: 16, marginBottom: 22 },
  body: { fontFamily: FONTS.body, fontSize: 16, lineHeight: 24, marginTop: 12, textAlign: 'center' },
  label: { fontFamily: FONTS.bodyBold, fontSize: 15.5, marginBottom: 6 },
  hint: { fontFamily: FONTS.body, fontSize: 13.5, marginTop: 6 },
  error: { fontFamily: FONTS.bodyMedium, fontSize: 14.5, marginTop: 8 },
  googleBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, height: 52, borderWidth: 1, borderRadius: 999 },
  googleText: { fontFamily: FONTS.bodyBold, fontSize: 16.5, color: '#1F1F1F' },
  orRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 22 },
  orLine: { flex: 1, height: 1 },
  orText: { fontFamily: FONTS.body, fontSize: 14 },
  phoneBox: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, height: 54 },
  prefix: { fontFamily: FONTS.bodyBold, fontSize: 17, paddingHorizontal: 14, borderRightWidth: 1, height: '60%', textAlignVertical: 'center', lineHeight: 30 },
  input: { flex: 1, fontFamily: FONTS.bodyMedium, fontSize: 18, paddingHorizontal: 12, letterSpacing: 1, paddingVertical: 0 },
  otpInput: { borderWidth: 1, height: 58, fontFamily: FONTS.bodyBold, fontSize: 26, letterSpacing: 12, textAlign: 'center', paddingVertical: 0 },
  primaryBtn: { height: 52, borderRadius: 999, alignItems: 'center', justifyContent: 'center', marginTop: 18 },
  primaryText: { fontFamily: FONTS.bodyBold, fontSize: 17 },
  linkRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
  link: { fontFamily: FONTS.bodyMedium, fontSize: 15 },
  consent: { fontFamily: FONTS.body, fontSize: 13, lineHeight: 19, marginTop: 28, textAlign: 'center' },
  locIcon: { width: 104, height: 104, borderRadius: 52, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  notice: { fontFamily: FONTS.bodyMedium, fontSize: 14.5, lineHeight: 21, borderWidth: 1, borderRadius: 10, padding: 12, marginTop: 16, alignSelf: 'stretch' },
});
