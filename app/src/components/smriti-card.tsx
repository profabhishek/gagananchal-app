import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Issue } from '@/lib/api';
import { smritiText } from '@/lib/i18n';
import { useSettings } from '@/lib/settings';
import { FONTS } from '@/lib/themes';

import { PinIcon } from './icons';

const THUMB_W = 92;

/** One "Smriti Ke Sandarbh Se" entry: its first page beside the country, author, special issue and length. */
export function SmritiCard({ issue, width, color, onPress }: { issue: Issue; width: number; color: string; onPress: () => void }) {
  const { theme, t, lang } = useSettings();
  const { heading, author, country, source } = smritiText(issue, lang);
  const pages = `${issue.page_count} ${t(issue.page_count === 1 ? 'smritiPage' : 'smritiPages')}`;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[heading, author, country, source, pages].filter(Boolean).join(', ')}
      style={({ pressed }) => [styles.card, { width, backgroundColor: theme.surface, borderColor: theme.line, borderRadius: theme.radius + 4 }, pressed && { opacity: 0.8 }]}
    >
      <View style={[styles.thumb, { borderColor: theme.line }]}>
        {issue.cover ? (
          <Image source={{ uri: issue.cover }} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top" transition={250} cachePolicy="disk" recyclingKey={String(issue.id)} />
        ) : null}
      </View>
      <View style={styles.body}>
        {!!country && country !== heading && (
          <View style={styles.country}>
            <PinIcon size={15} color={color} />
            <Text style={[styles.countryText, { color }]} numberOfLines={1}>
              {country}
            </Text>
          </View>
        )}
        <Text style={[styles.heading, { color: theme.ink }]} numberOfLines={3}>
          {heading}
        </Text>
        {!!author && (
          <Text style={[styles.author, { color: theme.ink }]} numberOfLines={2}>
            {author}
          </Text>
        )}
        {!!source && (
          <Text style={[styles.source, { color: theme.muted }]} numberOfLines={2}>
            {issue.is_special ? `${t('special')}: ${source}` : source}
          </Text>
        )}
        <View style={styles.foot}>
          <Text style={[styles.pages, { color: theme.muted }]}>{pages}</Text>
          <View style={[styles.read, { backgroundColor: color }]}>
            <Text style={styles.readText}>{t('smritiRead')}</Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', borderWidth: 1, padding: 12, gap: 14 },
  thumb: { width: THUMB_W, height: THUMB_W * 1.42, borderWidth: 1, borderRadius: 4, overflow: 'hidden', backgroundColor: '#fff' },
  body: { flex: 1 },
  country: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  countryText: { flex: 1, fontFamily: FONTS.bodyBold, fontSize: 14.5, lineHeight: 21 },
  heading: { fontFamily: FONTS.bodyBold, fontSize: 19, lineHeight: 27 },
  author: { fontFamily: FONTS.bodyMedium, fontSize: 15.5, lineHeight: 22 },
  source: { fontFamily: FONTS.body, fontSize: 14, lineHeight: 20 },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 'auto', paddingTop: 8 },
  pages: { fontFamily: FONTS.bodyMedium, fontSize: 14, lineHeight: 20 },
  read: { borderRadius: 999, paddingHorizontal: 16, paddingVertical: 5 },
  readText: { fontFamily: FONTS.bodyBold, fontSize: 14, lineHeight: 20, color: '#FFF6E4' },
});
