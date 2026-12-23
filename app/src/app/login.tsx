import { router } from 'expo-router';
import { useEffect } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LoginForm } from '@/components/login-form';
import { ScreenHeader } from '@/components/screen-header';
import { useAuth } from '@/lib/auth';
import { useSettings } from '@/lib/settings';

/** iPhone: opened when a reader wants to like, comment or send an entry. Goes back by itself after login. */
export default function LoginScreen() {
  const { theme, t } = useSettings();
  const { token } = useAuth();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!token) return;
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [token]);

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: theme.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenHeader title={t('login')} />
      <ScrollView contentContainerStyle={{ padding: 22, paddingBottom: insets.bottom + 30, maxWidth: 520, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
        <LoginForm title={t('login')} intro={t('loginToInteract')} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
