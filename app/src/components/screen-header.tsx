import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSettings } from '@/lib/settings';

import { BackIcon } from './icons';
import { OrnamentBand } from './ornament';

export function ScreenHeader({ title }: { title: string }) {
  const { theme, t } = useSettings();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: insets.top + 4, paddingHorizontal: 12 }}>
      <View style={styles.row}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} hitSlop={10} style={styles.back} accessibilityRole="button" accessibilityLabel={t('back')}>
          <BackIcon color={theme.ink} />
        </Pressable>
        <Text style={[styles.title, { color: theme.primary, fontFamily: theme.titleFont }]} numberOfLines={1} adjustsFontSizeToFit>{title}</Text>
      </View>
      <View style={{ paddingHorizontal: 6 }}>
        <OrnamentBand theme={theme} height={14} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingBottom: 4 },
  back: { padding: 8 },
  title: { flex: 1, fontSize: 28, lineHeight: 44 },
});

