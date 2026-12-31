import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Issue } from '@/lib/api';
import { issueAuthor, issueHeading, issueOrigin, issueSubheading } from '@/lib/i18n';
import { useSettings } from '@/lib/settings';
import { FONTS } from '@/lib/themes';

/** A cover in the shelf grid, with its period and volume/issue underneath. */
export function IssueCover({ issue, width, onPress, progress }: { issue: Issue; width: number; onPress: () => void; progress?: number }) {
  const { theme, lang } = useSettings();
  const height = width * 1.294; // Gagananchal pages are 612 × 792 pt

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${issueHeading(issue, lang)} ${issueSubheading(issue, lang)}`}
      style={({ pressed }) => [{ width, transform: [{ scale: pressed ? 0.97 : 1 }] }]}
    >
      <View style={[styles.coverWrap, { width, height, borderRadius: Math.min(theme.radius, 8), backgroundColor: theme.line }]}>
        {issue.cover ? (
          <Image source={{ uri: issue.cover }} style={StyleSheet.absoluteFill} contentFit="cover" transition={250} cachePolicy="disk" recyclingKey={String(issue.id)} />
        ) : null}
        {issue.is_special && (
          <View style={[styles.ribbon, { backgroundColor: theme.accent }]}>
            <Text style={[styles.ribbonText, { color: '#fff' }]}>{lang === 'hi' ? 'विशेषांक' : 'Special'}</Text>
          </View>
        )}
        {progress !== undefined && progress > 0 && (
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${Math.min(100, progress * 100)}%`, backgroundColor: theme.accent }]} />
          </View>
        )}
      </View>
      <Text style={[styles.title, { color: theme.ink }]} numberOfLines={2}>
        {issueHeading(issue, lang)}
      </Text>
      {!!issue.section &&
        [issueAuthor(issue, lang), issueOrigin(issue, lang)].filter(Boolean).map((line) => (
          <Text key={line} style={[styles.sub, { color: theme.muted }]} numberOfLines={1}>
            {line}
          </Text>
        ))}
      {!issue.section && !!issueSubheading(issue, lang) && (
        <Text style={[styles.sub, { color: theme.muted }]} numberOfLines={1}>
          {issueSubheading(issue, lang)}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  coverWrap: {
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 5 },
    elevation: 5,
  },
  ribbon: { position: 'absolute', top: 8, right: 0, paddingHorizontal: 8, paddingVertical: 2, borderTopLeftRadius: 4, borderBottomLeftRadius: 4 },
  ribbonText: { fontFamily: FONTS.bodyBold, fontSize: 11 },
  progressTrack: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 4, backgroundColor: 'rgba(0,0,0,0.25)' },
  progressFill: { height: 4 },
  title: { fontFamily: FONTS.bodyBold, fontSize: 15, marginTop: 10, lineHeight: 20 },
  sub: { fontFamily: FONTS.body, fontSize: 13, lineHeight: 17 },
});
