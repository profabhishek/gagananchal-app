import { Tabs } from 'expo-router';
import { Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FormIcon, HomeIcon, InstitutionIcon, ProfileIcon } from '@/components/icons';
import { useEntries } from '@/lib/contributions';
import { useSettings } from '@/lib/settings';
import { FONTS } from '@/lib/themes';

export { AppErrorBoundary as ErrorBoundary } from '@/components/error-boundary';

/** Bottom menu: Home · Submit · Institutions · Profile. A dot marks Submit while entries are open. */
export default function TabsLayout() {
  const { theme, t } = useSettings();
  const { open } = useEntries();
  const insets = useSafeAreaInsets();
  const bottom = Math.max(insets.bottom, Platform.OS === 'android' ? 8 : 6);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.primary,
        tabBarInactiveTintColor: theme.muted,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          backgroundColor: theme.surface,
          borderTopColor: theme.line,
          borderTopWidth: 1,
          height: 64 + bottom,
          paddingBottom: bottom,
          paddingTop: 6,
        },
        // Devanagari needs extra line height, or the vowel signs are cut off
        tabBarLabelStyle: { fontFamily: FONTS.bodyMedium, fontSize: 12.5, lineHeight: 20, marginTop: 1, paddingBottom: 2 },
        sceneStyle: { backgroundColor: theme.bg },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: t('tabHome'), tabBarIcon: ({ color, focused }) => <HomeIcon color={String(color)} filled={focused} /> }}
      />
      <Tabs.Screen
        name="form"
        options={{
          title: t('tabForm'),
          tabBarAccessibilityLabel: open.length ? `${t('tabForm')}, ${t('entriesOpen')}` : t('tabForm'),
          tabBarIcon: ({ color, focused }) => (
            <View>
              <FormIcon color={String(color)} filled={focused} />
              {open.length > 0 && <View style={{ position: 'absolute', top: -3, right: -5, width: 11, height: 11, borderRadius: 6, backgroundColor: '#D32F2F', borderWidth: 1.5, borderColor: theme.surface }} />}
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="institutions"
        options={{ title: t('tabInstitutions'), tabBarIcon: ({ color, focused }) => <InstitutionIcon color={String(color)} filled={focused} /> }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: t('tabProfile'), tabBarIcon: ({ color, focused }) => <ProfileIcon color={String(color)} filled={focused} /> }}
      />
    </Tabs>
  );
}
