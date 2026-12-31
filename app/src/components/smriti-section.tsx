import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';

import type { SmritiKey } from '@/lib/api';
import { useSettings } from '@/lib/settings';
import { SMRITI } from '@/lib/smriti';
import { FONTS } from '@/lib/themes';

/** Deep colours that carry cream text on every theme. */
export const SMRITI_COLORS: Record<SmritiKey, string> = {
  videshi_kalam: '#23486B',
  videshi_nanhi_kalam: '#1F6350',
  pravasi_kalam: '#8A4B1C',
  atal_kavita: '#7A1F2B',
};
export const CREAM = '#FFF6E4';
export const GOLD = '#E3B75C';

/** "Smriti Ke Sandarbh Se" on Home: four coloured cards, short enough that the issues below stay in view. */
export function SmritiSection() {
  const { theme, t, lang } = useSettings();
  const { width } = useWindowDimensions();
  const four = width >= 700;

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <Text style={[styles.title, { color: theme.ink }]}>{t('smritiTitle')}</Text>
        <View style={[styles.rule, { backgroundColor: theme.accent }]} />
        <View style={[styles.diamond, { backgroundColor: theme.accent }]} />
      </View>
      <View style={styles.grid}>
        {SMRITI.map((s) => (
          <Pressable
            key={s.key}
            onPress={() => router.push({ pathname: '/smriti', params: { section: s.key } })}
            style={({ pressed }) => [styles.card, { flexBasis: four ? '22%' : '45%', backgroundColor: SMRITI_COLORS[s.key], borderRadius: theme.radius + 6 }, pressed && { opacity: 0.85 }]}
            accessibilityRole="button"
            accessibilityLabel={s[lang]}
          >
            <View style={styles.motif} pointerEvents="none">
              <Motif name={s.key} />
            </View>
            <Text style={styles.label}>{s[lang]}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/** Large line drawing in the corner of a card: nib and globe, pencil and stars, bird, lotus. */
export function Motif({ name, size = 74 }: { name: SmritiKey; size?: number }) {
  const line = { stroke: GOLD, strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } as const;
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      {name === 'videshi_kalam' && (
        <G {...line}>
          <Circle cx={24} cy={24} r={17} />
          <Ellipse cx={24} cy={24} rx={7.5} ry={17} />
          <Path d="M7 24h34M9.5 15.5h29M9.5 32.5h29" />
        </G>
      )}
      {name === 'videshi_nanhi_kalam' && (
        <G {...line}>
          <Path d="M9 39l2.5-9L31 10.5l6.5 6.5L18 36.5 9 39zM27 14.5l6.5 6.5M11.5 30l6.5 6.5" />
          <Path d="M11 9l1.4 3 3.2.4-2.4 2.2.7 3.2L11 16.200l-2.900 1.600.700-3.200-2.400-2.200 3.200-.400L11 9z" />
          <Path d="M37 31l1 2.200 2.400.300-1.800 1.600.500 2.400L37 36.300l-2.100 1.200.500-2.400-1.800-1.600 2.400-.300L37 31z" />
        </G>
      )}
      {name === 'pravasi_kalam' && (
        <G {...line}>
          <Path d="M6 27c7 1 11-1 14-6 2-6 6-12 14-14-1 5-1 8-1 11 3-2 6-1 8 1l3 2-4 1c-1 9-8 14-17 13L12 41c1-4 3-6 5-7-5 0-9-3-11-7z" />
          <Path d="M20 21c3 1 6 0 8-3" />
          <Circle cx={36.5} cy={21} r={0.8} fill={GOLD} />
        </G>
      )}
      {name === 'atal_kavita' && (
        <G {...line}>
          <Path d="M24 9c5 5 7 11 7 16s-3 9-7 11c-4-2-7-6-7-11s2-11 7-16z" />
          <Path d="M17.500 19C14 16.500 11 15.500 8.500 15.500c0 9 6 18 15.500 20.500 9.500-2.500 15.500-11.500 15.500-20.500-2.500 0-5.500 1-9 3.500" />
          <Path d="M10 25c-3 .500-5 1.500-7 3 4 6 12 9 21 8 9 1 17-2 21-8-2-1.500-4-2.500-7-3" />
        </G>
      )}
    </Svg>
  );
}

const styles = StyleSheet.create({
  wrap: { marginHorizontal: 18, marginTop: 20 },
  head: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  title: { fontFamily: FONTS.bodyBold, fontSize: 20, lineHeight: 30, marginRight: 12 },
  rule: { flex: 1, height: 1, opacity: 0.6 },
  diamond: { width: 7, height: 7, transform: [{ rotate: '45deg' }], marginLeft: 5 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card: { flexGrow: 1, minHeight: 74, overflow: 'hidden', justifyContent: 'flex-end', paddingHorizontal: 13, paddingVertical: 10 },
  motif: { position: 'absolute', right: -14, top: -14, opacity: 0.36 },
  label: { fontFamily: FONTS.bodyBold, fontSize: 15, lineHeight: 21.5, color: CREAM },
});
