import { Mukta_400Regular, Mukta_500Medium, Mukta_700Bold, useFonts } from '@expo-google-fonts/mukta';
import { TiroDevanagariHindi_400Regular } from '@expo-google-fonts/tiro-devanagari-hindi';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useOpenIssueFromNotification } from '@/lib/notification-open';
import { enablePush } from '@/lib/notifications';
import { SettingsProvider, useSettings } from '@/lib/settings';

SplashScreen.preventAutoHideAsync().catch(() => {});

function AppShell() {
  const { ready, theme, settings } = useSettings();
  const [fontsLoaded] = useFonts({ Mukta_400Regular, Mukta_500Medium, Mukta_700Bold, TiroDevanagariHindi_400Regular });
  const loaded = ready && fontsLoaded;
  useOpenIssueFromNotification(loaded);

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync().catch(() => {});
  }, [loaded]);

  // Register for "new issue" notifications (asks permission the first time only).
  useEffect(() => {
    if (!ready || !settings.notifications || Platform.OS === 'web') return;
    const timer = setTimeout(() => enablePush(settings.lang).catch(() => {}), 2500);
    return () => clearTimeout(timer);
  }, [ready, settings.notifications, settings.lang]);

  if (!loaded) return null;

  return (
    <>
      <StatusBar style={theme.dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.bg }, animation: 'slide_from_right' }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="issue/[id]" options={{ animation: 'fade', contentStyle: { backgroundColor: theme.readerBg } }} />
        <Stack.Screen name="bookmarks" />
        <Stack.Screen name="settings" />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <SettingsProvider>
        <AppShell />
      </SettingsProvider>
    </SafeAreaProvider>
  );
}
