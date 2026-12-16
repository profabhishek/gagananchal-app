import { Image } from 'expo-image';
import { Linking, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ICCR_URL, MEA_URL } from '@/lib/config';
import { useSettings } from '@/lib/settings';

import { OrnamentBand } from './ornament';

const ICCR_LOGO = require('../../assets/images/iccr-logo.png');
const MEA_EMBLEM = require('../../assets/images/mea-emblem.png');

/**
 * Top bar of every tab: ICCR logo (left) and the State Emblem for the Ministry of External Affairs (right),
 * each opening its website in the phone's browser, with the screen's title in between.
 */
export function BrandBar({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  const { theme, t } = useSettings();
  const insets = useSafeAreaInsets();
  const open = (url: string) => Linking.openURL(url).catch(() => {});

  return (
    <View style={[{ paddingTop: insets.top + 4 }, style]}>
      <View style={styles.row}>
        <Pressable onPress={() => open(ICCR_URL)} hitSlop={6} style={styles.logoBtn} accessibilityRole="link" accessibilityLabel={t('openIccr')}>
          <Image source={ICCR_LOGO} style={styles.iccr} contentFit="contain" tintColor={theme.primary} />
        </Pressable>
        <View style={styles.middle}>{children}</View>
        <Pressable onPress={() => open(MEA_URL)} hitSlop={6} style={styles.logoBtn} accessibilityRole="link" accessibilityLabel={t('openMea')}>
          <Image source={MEA_EMBLEM} style={styles.emblem} contentFit="contain" tintColor={theme.ink} />
        </Pressable>
      </View>
      <View style={{ paddingHorizontal: 18 }}>
        <OrnamentBand theme={theme} height={14} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingBottom: 4, gap: 6 },
  logoBtn: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  iccr: { width: 46, height: 46 },
  emblem: { width: 30, height: 50 },
  middle: { flex: 1, alignItems: 'center' },
});
