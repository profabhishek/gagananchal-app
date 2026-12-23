import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandBar } from '@/components/brand-bar';
import { LocationIcon } from '@/components/icons';
import { LoginForm, PrimaryButton } from '@/components/login-form';
import { useAuth } from '@/lib/auth';
import { APP_VERSION } from '@/lib/config';
import { useLocationGate } from '@/lib/location';
import { useSettings } from '@/lib/settings';
import { FONTS } from '@/lib/themes';

/** Android only: log in, then allow location. Shown until both are done. */
export default function WelcomeScreen() {
  const { theme, t } = useSettings();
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
        {token ? <LocationStep /> : <LoginForm title={t('welcome')} intro={t('loginIntro')} />}
        <Text style={[styles.consent, { color: theme.muted, marginTop: 18 }]}>v{APP_VERSION}</Text>
      </ScrollView>
    </KeyboardAvoidingView>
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

const styles = StyleSheet.create({
  brand: { fontSize: 32, lineHeight: 48, textAlign: 'center' },
  h1: { fontFamily: FONTS.bodyBold, fontSize: 26, marginTop: 8 },
  body: { fontFamily: FONTS.body, fontSize: 16, lineHeight: 24, marginTop: 12, textAlign: 'center' },
  link: { fontFamily: FONTS.bodyMedium, fontSize: 15 },
  consent: { fontFamily: FONTS.body, fontSize: 13, lineHeight: 19, textAlign: 'center' },
  locIcon: { width: 104, height: 104, borderRadius: 52, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  notice: { fontFamily: FONTS.bodyMedium, fontSize: 14.5, lineHeight: 21, borderWidth: 1, borderRadius: 10, padding: 12, marginTop: 16, alignSelf: 'stretch' },
});
