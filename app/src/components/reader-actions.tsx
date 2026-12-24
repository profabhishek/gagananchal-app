import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';

import { useSettings } from '@/lib/settings';
import type { Social } from '@/lib/social';
import { FONTS } from '@/lib/themes';

import { CommentIcon, HeartIcon, ShareIcon } from './icons';

const LIKED = '#E5484D';

type Props = { counts: Social | null; onLike: () => void; onComment: () => void; onShare: () => void; vertical?: boolean };

/** Like, comment and share. Always on screen in the reader; stacked beside the page when the phone is held sideways. */
export function ReaderActions({ counts, onLike, onComment, onShare, vertical }: Props) {
  const { theme, t } = useSettings();
  const liked = !!counts?.liked;
  const [scale] = useState(() => new Animated.Value(1));
  const wasLiked = useRef(liked);

  // a small pop when the heart fills
  useEffect(() => {
    if (liked && !wasLiked.current) {
      Animated.sequence([
        Animated.timing(scale, { toValue: 1.35, duration: 110, useNativeDriver: true }),
        Animated.spring(scale, { toValue: 1, friction: 4, useNativeDriver: true }),
      ]).start();
    }
    wasLiked.current = liked;
  }, [liked, scale]);

  const ink = theme.readerInk;
  return (
    <View style={vertical ? styles.column : styles.row}>
      <Action label={t(liked ? 'liked' : 'like')} count={counts?.likes} onPress={onLike} vertical={vertical} active={liked}>
        <Animated.View style={{ transform: [{ scale }] }}>
          <HeartIcon color={liked ? LIKED : ink} filled={liked} size={23} />
        </Animated.View>
      </Action>
      <Action label={t('comment')} count={counts?.comments} onPress={onComment} vertical={vertical}>
        <CommentIcon color={ink} size={23} />
      </Action>
      <Action label={t('share')} onPress={onShare} vertical={vertical}>
        <ShareIcon color={ink} size={22} />
      </Action>
    </View>
  );
}

function Action({ label, count, onPress, vertical, active, children }: { label: string; count?: number; onPress: () => void; vertical?: boolean; active?: boolean; children: ReactNode }) {
  const { theme } = useSettings();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        vertical ? styles.round : styles.pill,
        { backgroundColor: active ? `${LIKED}2E` : `${theme.readerInk}17`, borderColor: active ? `${LIKED}80` : `${theme.readerInk}26` },
        pressed && { opacity: 0.6 },
      ]}
      accessibilityRole="button"
      accessibilityLabel={count ? `${label}, ${count}` : label}
      accessibilityState={active === undefined ? undefined : { selected: active }}
    >
      {children}
      {vertical ? (
        !!count && <Text style={[styles.small, { color: theme.readerInk }]}>{short(count)}</Text>
      ) : (
        <Text style={[styles.label, { color: theme.readerInk }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
          {count ? `${short(count)} ` : ''}
          {label}
        </Text>
      )}
    </Pressable>
  );
}

/** 1250 → 1.2K */
function short(n: number): string {
  return n < 1000 ? String(n) : `${Math.floor(n / 100) / 10}K`;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  column: { gap: 8, alignItems: 'center' },
  pill: { flex: 1, height: 48, borderRadius: 24, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 8 },
  round: { width: 50, minHeight: 46, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 3 },
  label: { fontFamily: FONTS.bodyMedium, fontSize: 14.5, lineHeight: 22, flexShrink: 1 },
  small: { fontFamily: FONTS.bodyMedium, fontSize: 11, lineHeight: 14 },
});
