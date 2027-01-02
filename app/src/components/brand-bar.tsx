import { Image } from 'expo-image';
import { Linking, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ICCR_URL, MEA_URL } from '@/lib/config';
import { useSettings } from '@/lib/settings';
import { FONTS } from '@/lib/themes';

import { OrnamentBand } from './ornament';

const ICCR_LOGO = require('../../assets/images/iccr-logo.png');
const MEA_EMBLEM = require('../../assets/images/mea-emblem.png');

/**
 * Top bar of every tab: the State Emblem for the Ministry of External Affairs (left) and the ICCR logo (right),
 * each opening its website in the phone's browser, with the screen's title in between.
 */
export function BrandBar({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  const { theme, t } = useSettings();
  const insets = useSafeAreaInsets();
  const open = (url: string) => Linking.openURL(url).catch(() => {});

  return (
    <View style={[{ paddingTop: insets.top + 4 }, style]}>
      <View style={styles.row}>
        <Pressable onPress={() => open(MEA_URL)} hitSlop={6} style={styles.logoBtn} accessibilityRole="link" accessibilityLabel={t('openMea')}>
          <Image source={MEA_EMBLEM} style={styles.emblem} contentFit="contain" tintColor={theme.ink} />
        </Pressable>
        <View style={styles.middle}>{children}</View>
        <Pressable onPress={() => open(ICCR_URL)} hitSlop={6} style={styles.logoBtn} accessibilityRole="link" accessibilityLabel={t('openIccr')}>
          <Image source={ICCR_LOGO} style={styles.iccr} contentFit="contain" tintColor={theme.primary} />
          <Text style={[styles.iccrText, { color: theme.primary }]}>ICCR</Text>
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
  logoBtn: { width: 54, minHeight: 60, alignItems: 'center', justifyContent: 'center' },
  iccr: { width: 44, height: 44 },
  iccrText: { fontFamily: FONTS.bodyBold, fontSize: 13, lineHeight: 17, letterSpacing: 0.5 },
  emblem: { width: 34, height: 57 },
  middle: { flex: 1, alignItems: 'center' },
});
