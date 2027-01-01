import { Mukta_400Regular, Mukta_500Medium, Mukta_700Bold, useFonts } from '@expo-google-fonts/mukta';
import { TiroDevanagariHindi_400Regular } from '@expo-google-fonts/tiro-devanagari-hindi';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider, LOGIN_REQUIRED, useAuth } from '@/lib/auth';
import { ASK_NOTIFICATIONS_ON_START } from '@/lib/config';
import { EntriesProvider } from '@/lib/contributions';
import { LOCATION_REQUIRED, LocationProvider, useLocationGate } from '@/lib/location';
import { useOpenIssueFromNotification } from '@/lib/notification-open';
import { disablePush, enablePush } from '@/lib/notifications';
import { SettingsProvider, useSettings } from '@/lib/settings';

// Shows what went wrong instead of closing the app when a screen fails
export { AppErrorBoundary as ErrorBoundary } from '@/components/error-boundary';

SplashScreen.preventAutoHideAsync().catch(() => {});

function AppShell() {
  const { ready, theme, settings } = useSettings();
  const auth = useAuth();
  const location = useLocationGate();
  const [fontsLoaded] = useFonts({ Mukta_400Regular, Mukta_500Medium, Mukta_700Bold, TiroDevanagariHindi_400Regular });

  const loaded = ready && fontsLoaded && auth.ready && location.status !== 'checking';
  // Android: the app opens only after login (and with location allowed, while ASK_LOCATION is on). iPhone: always open.
  const loggedIn = !LOGIN_REQUIRED || !!auth.token;
  const located = !LOCATION_REQUIRED || location.status === 'granted';
  const open = loggedIn && located;

  useOpenIssueFromNotification(loaded && open);

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync().catch(() => {});
  }, [loaded]);

  // Every start: count this install (city from the connection), and register for "new issue"
  // notifications if they are switched on and allowed on the phone.
  useEffect(() => {
    if (!loaded || !open || Platform.OS === 'web') return;
    const timer = setTimeout(() => {
      if (settings.notifications) enablePush(settings.lang, auth.token, ASK_NOTIFICATIONS_ON_START).catch(() => {});
      else disablePush(settings.lang, auth.token).catch(() => {});
    }, 2500);
    return () => clearTimeout(timer);
  }, [loaded, open, settings.notifications, settings.lang, auth.token]);

  if (!loaded) return null;

  return (
    <>
      <StatusBar style={theme.dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.bg }, animation: 'slide_from_right' }}>
        <Stack.Protected guard={open}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="issue/[id]" options={{ animation: 'fade', contentStyle: { backgroundColor: theme.readerBg } }} />
          <Stack.Screen name="bookmarks" />
          <Stack.Screen name="comments/[id]" />
          <Stack.Screen name="smriti" />
          <Stack.Screen name="contribute" />
          <Stack.Screen name="scholar-form" />
          <Stack.Screen name="my-entries" />
          <Stack.Screen name="feedback" />
          <Stack.Screen name="blocked" />
          <Stack.Screen name="login" />
        </Stack.Protected>
        <Stack.Protected guard={!open}>
          <Stack.Screen name="welcome" options={{ animation: 'fade' }} />
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <SettingsProvider>
        <AuthProvider>
          <LocationProvider>
            <EntriesProvider>
              <AppShell />
            </EntriesProvider>
          </LocationProvider>
        </AuthProvider>
      </SettingsProvider>
    </SafeAreaProvider>
  );
}
