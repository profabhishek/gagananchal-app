import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  FlatList,
  Modal,
  Pressable,
  Share,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import { BackIcon, BookmarkIcon, CloseIcon, GridIcon, ZoomInIcon, ZoomOutIcon } from '@/components/icons';
import { ReaderActions } from '@/components/reader-actions';
import { fetchIssue, type IssueDetail } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { WEBSITE_URL } from '@/lib/config';
import { issueHeading, issueSubheading } from '@/lib/i18n';
import { useSettings } from '@/lib/settings';
import { social, type Social } from '@/lib/social';
import { getBookmarks, getProgress, saveProgress, toggleBookmark } from '@/lib/storage';
import { FONTS } from '@/lib/themes';
import { buildReaderHtml } from '@/reader/reader-html';

type Msg =
  | { type: 'ready' | 'page'; page: number; total: number; spread: boolean }
  | { type: 'zoom'; open: boolean }
  | { type: 'error'; message: string };

export default function ReaderScreen() {
  const params = useLocalSearchParams<{ id: string; page?: string }>();
  const issueId = Number(params.id);
  const { theme, t, lang } = useSettings();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const sideways = height < 480 && width > height; // a phone held sideways: the bars go beside the page

  const [issue, setIssue] = useState<IssueDetail | null>(null);
  const [startPage, setStartPage] = useState<number | null>(null);
  const [error, setError] = useState(false);
  const [ready, setReady] = useState(false);
  const [page, setPage] = useState(1);
  const [spread, setSpread] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [gridOpen, setGridOpen] = useState(false);
  const [bookmarkedPages, setBookmarkedPages] = useState<Set<number>>(new Set());
  const [toast, setToast] = useState<string | null>(null);
  const { token } = useAuth();
  const [counts, setCounts] = useState<Social | null>(null);

  // also after coming back from the comments or the login screen
  useFocusEffect(
    useCallback(() => {
      let current = true;
      social.get(issueId, token).then(
        (s) => current && setCounts(s),
        () => {},
      );
      return () => {
        current = false;
      };
    }, [issueId, token]),
  );

  const webRef = useRef<ComponentRef<typeof WebView>>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Loads the issue and where the reader stopped; state is set only when everything has arrived.
  const load = useCallback(
    () =>
      Promise.all([fetchIssue(issueId), getProgress(issueId), getBookmarks()]).then(
        ([res, progress, marks]) => {
          const total = res.data.pages.length;
          const requested = Number(params.page);
          const start = requested > 0 ? requested : progress && progress.page < total ? progress.page : 1;
          const clamped = Math.min(Math.max(1, start), Math.max(1, total));
          setBookmarkedPages(new Set(marks.filter((b) => b.issueId === issueId).map((b) => b.page)));
          setStartPage(clamped);
          setPage(clamped);
          setIssue(res.data);
          setError(false);
        },
        () => setError(true),
      ),
    [issueId, params.page],
  );

  useEffect(() => {
    load();
  }, [load]);

  // The HTML is built once per issue; later page changes go through window.reader.goTo().
  const html = useMemo(
    () => (issue && startPage ? buildReaderHtml({ pages: issue.pages, startPage, bg: theme.readerBg, accent: theme.accent }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [issue, startPage],
  );

  useEffect(() => {
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, []);

  // Android back button: close zoom / page grid first.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (zoomOpen) {
        webRef.current?.injectJavaScript('window.reader && window.reader.closeZoom(); true;');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [zoomOpen]);

  const total = issue?.pages.length ?? 0;

  const onMessage = (e: WebViewMessageEvent) => {
    let msg: Msg;
    try {
      msg = JSON.parse(e.nativeEvent.data) as Msg;
    } catch {
      return;
    }
    if (msg.type === 'ready' || msg.type === 'page') {
      setReady(true);
      setPage(msg.page);
      setSpread(msg.spread);
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => {
        saveProgress({ issueId, page: msg.page, total: msg.total, updatedAt: Date.now() });
      }, 600);
    } else if (msg.type === 'zoom') {
      setZoomOpen(msg.open);
    } else if (msg.type === 'error') {
      setError(true);
    }
  };

  const goTo = (n: number) => {
    webRef.current?.injectJavaScript(`window.reader && window.reader.goTo(${Math.round(n)}); true;`);
  };

  const zoom = (how: 'zoomIn' | 'zoomOut') => {
    webRef.current?.injectJavaScript(`window.reader && window.reader.${how}(); true;`);
  };

  // In a two-page spread the right-hand page is page + 1.
  const visiblePages = spread && page > 1 && page < total ? [page, page + 1] : [page];
  const isMarked = visiblePages.some((p) => bookmarkedPages.has(p));

  const onBookmark = async () => {
    if (!issue) return;
    const target = visiblePages.find((p) => bookmarkedPages.has(p)) ?? page;
    const added = await toggleBookmark({
      issueId,
      page: target,
      issueTitle: issueHeading(issue, 'hi') + '|' + issueHeading(issue, 'en'),
      thumb: issue.pages[target - 1]?.thumb ?? issue.cover,
    });
    Haptics.selectionAsync().catch(() => {});
    setBookmarkedPages((s) => {
      const next = new Set(s);
      if (added) next.add(target);
      else next.delete(target);
      return next;
    });
    setToast(added ? t('bookmarkAdded') : t('bookmarkRemoved'));
    setTimeout(() => setToast(null), 1600);
  };

  const onLike = () => {
    if (!token) {
      router.push('/login');
      return;
    }
    const before = counts;
    const on = !counts?.liked;
    Haptics.selectionAsync().catch(() => {});
    setCounts((c) => ({ likes: Math.max(0, (c?.likes ?? 0) + (on ? 1 : -1)), liked: on, comments: c?.comments ?? 0 }));
    social.like(issueId, on, token).then(setCounts, () => {
      setCounts(before);
      setToast(t('noInternet'));
      setTimeout(() => setToast(null), 2200);
    });
  };

  const onShare = () => {
    if (!issue) return;
    Share.share({ message: `${issueHeading(issue, lang)} · ${t('appName')}\n${issue.share_url ?? WEBSITE_URL}` }).catch(() => {});
  };

  if (error && !issue) {
    return (
      <View style={[styles.center, { backgroundColor: theme.readerBg }]}>
        <Text style={[styles.msg, { color: theme.readerInk }]}>{t('openError')}</Text>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Pressable onPress={() => router.back()} style={[styles.pill, { borderColor: theme.readerInk }]}>
            <Text style={[styles.pillText, { color: theme.readerInk }]}>{t('back')}</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setError(false);
              load();
            }}
            style={[styles.pill, { backgroundColor: theme.accent, borderColor: theme.accent }]}
          >
            <Text style={[styles.pillText, { color: '#fff' }]}>{t('retry')}</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const pageLabel = visiblePages.length === 2 ? `${visiblePages[0]}–${visiblePages[1]}` : String(page);
  const gridColumns = width >= 900 ? 6 : width >= 600 ? 5 : 3;
  const thumbW = Math.floor((width - 16 * 2 - 10 * (gridColumns - 1)) / gridColumns);

  const actions = (
    <ReaderActions
      counts={counts}
      onLike={onLike}
      onComment={() => router.push({ pathname: '/comments/[id]', params: { id: String(issueId) } })}
      onShare={onShare}
      vertical={sideways}
    />
  );
  const backButton = (
    <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} hitSlop={6} style={styles.barBtn} accessibilityRole="button" accessibilityLabel={t('back')}>
      <BackIcon color={theme.readerInk} />
    </Pressable>
  );
  const bookmarkButton = (
    <Pressable onPress={onBookmark} hitSlop={6} style={styles.barBtn} accessibilityRole="button" accessibilityLabel={t('bookmarks')} accessibilityState={{ selected: isMarked }}>
      <BookmarkIcon color={isMarked ? theme.accent : theme.readerInk} filled={isMarked} />
    </Pressable>
  );
  // always on screen; pinching and double-tapping the page work as well
  const zoomButtons = (
    <>
      <Pressable
        onPress={() => zoom('zoomOut')}
        disabled={!zoomOpen}
        hitSlop={4}
        style={({ pressed }) => [styles.barBtn, { opacity: !zoomOpen ? 0.35 : pressed ? 0.6 : 1 }]}
        accessibilityRole="button"
        accessibilityLabel={t('zoomOut')}
        accessibilityState={{ disabled: !zoomOpen }}
      >
        <ZoomOutIcon color={theme.readerInk} />
      </Pressable>
      <Pressable
        onPress={() => zoom('zoomIn')}
        disabled={!ready}
        hitSlop={4}
        style={({ pressed }) => [styles.barBtn, { opacity: !ready ? 0.35 : pressed ? 0.6 : 1 }]}
        accessibilityRole="button"
        accessibilityLabel={t('zoomIn')}
        accessibilityState={{ disabled: !ready }}
      >
        <ZoomInIcon color={theme.readerInk} />
      </Pressable>
    </>
  );

  // The bars never hide and never cover the page: the page gets the space between them.
  return (
    <View style={{ flex: 1, backgroundColor: theme.readerBg, flexDirection: sideways ? 'row' : 'column' }}>
      {!sideways && (
        <View style={[styles.topBar, { paddingTop: insets.top + 4, backgroundColor: theme.readerBar }]}>
          {backButton}
          <View style={{ flex: 1 }}>
            <Text style={[styles.barTitle, { color: theme.readerInk }]} numberOfLines={1}>
              {issue ? issueHeading(issue, lang) : ''}
            </Text>
            {!!issue && !!issueSubheading(issue, lang) && (
              <Text style={[styles.barSub, { color: theme.readerInk }]} numberOfLines={1}>
                {issueSubheading(issue, lang)}
              </Text>
            )}
          </View>
          {zoomButtons}
          {bookmarkButton}
        </View>
      )}
      {sideways && (
        <View style={[styles.rail, { paddingTop: insets.top + 6, paddingBottom: insets.bottom + 6, paddingLeft: insets.left + 6, paddingRight: 6, backgroundColor: theme.readerBar }]}>
          {backButton}
          <View>{zoomButtons}</View>
          {bookmarkButton}
        </View>
      )}

      <View style={{ flex: 1 }}>
        {html && (
          <WebView
            ref={webRef}
            source={{ html, baseUrl: 'https://iccr.gov.in/' }}
            originWhitelist={['*']}
            onMessage={onMessage}
            style={{ flex: 1, backgroundColor: theme.readerBg }}
            containerStyle={{ backgroundColor: theme.readerBg }}
            scrollEnabled={false}
            bounces={false}
            overScrollMode="never"
            setSupportMultipleWindows={false}
            javaScriptEnabled
            domStorageEnabled
            cacheEnabled
            cacheMode="LOAD_DEFAULT"
            androidLayerType="hardware"
            automaticallyAdjustContentInsets={false}
            contentInsetAdjustmentBehavior="never"
            allowsBackForwardNavigationGestures={false}
            webviewDebuggingEnabled={__DEV__}
            onError={() => setError(true)}
          />
        )}
        {!ready && (
          <View style={[StyleSheet.absoluteFill, styles.center]} pointerEvents="none">
            <ActivityIndicator color={theme.accent} size="large" />
          </View>
        )}
      </View>

      {sideways ? (
        <View style={[styles.rail, { paddingTop: insets.top + 6, paddingBottom: insets.bottom + 6, paddingRight: insets.right + 8, backgroundColor: theme.readerBar }]}>
          {actions}
          <Pressable onPress={() => setGridOpen(true)} style={styles.railPages} accessibilityRole="button" accessibilityLabel={t('allPages')}>
            <GridIcon color={theme.readerInk} size={20} />
            <Text style={[styles.railText, { color: theme.readerInk }]}>{pageLabel}</Text>
          </Pressable>
        </View>
      ) : (
        <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 10, backgroundColor: theme.readerBar }]}>
          <View style={styles.pagesRow}>
            <Text style={[styles.pageText, { color: theme.readerInk }]}>
              {t('page')} {pageLabel} / {total || '–'}
            </Text>
            <View style={[styles.track, { backgroundColor: `${theme.readerInk}2B` }]}>
              <View style={{ height: 4, borderRadius: 2, width: `${total ? (page / total) * 100 : 0}%`, backgroundColor: theme.accent }} />
            </View>
            <Pressable onPress={() => setGridOpen(true)} hitSlop={8} style={styles.pagesBtn} accessibilityRole="button" accessibilityLabel={t('allPages')}>
              <GridIcon color={theme.readerInk} size={19} />
              <Text style={[styles.pageText, { color: theme.readerInk }]}>{t('allPages')}</Text>
            </Pressable>
          </View>
          {actions}
        </View>
      )}

      {toast && (
        <View style={[styles.toast, { top: insets.top + 70 }]} pointerEvents="none">
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      )}

      {/* All pages grid */}
      <Modal visible={gridOpen} animationType="slide" onRequestClose={() => setGridOpen(false)} presentationStyle="fullScreen">
        <View style={{ flex: 1, backgroundColor: theme.bg, paddingTop: insets.top }}>
          <View style={styles.gridHeader}>
            <Text style={[styles.gridTitle, { color: theme.ink }]}>{t('allPages')}</Text>
            <Pressable onPress={() => setGridOpen(false)} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('close')}>
              <CloseIcon color={theme.ink} />
            </Pressable>
          </View>
          {issue && (
            <FlatList
              key={`g${gridColumns}`}
              data={issue.pages}
              numColumns={gridColumns}
              keyExtractor={(p) => String(p.n)}
              initialScrollIndex={Math.max(0, Math.floor((page - 1) / gridColumns) * gridColumns)}
              getItemLayout={(_, index) => {
                const rowH = thumbW * 1.294 + 34;
                return { length: rowH, offset: rowH * Math.floor(index / gridColumns), index };
              }}
              columnWrapperStyle={{ gap: 10, paddingHorizontal: 16 }}
              contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}
              renderItem={({ item }) => {
                const current = visiblePages.includes(item.n);
                return (
                  <Pressable
                    onPress={() => {
                      setGridOpen(false);
                      goTo(item.n);
                    }}
                    style={{ width: thumbW, height: thumbW * 1.294 + 34 }}
                    accessibilityRole="button"
                    accessibilityLabel={`${t('page')} ${item.n}`}
                  >
                    <View style={[styles.thumbBox, { height: thumbW * 1.294, borderColor: current ? theme.accent : theme.line, borderWidth: current ? 3 : 1 }]}>
                      <Image source={{ uri: item.thumb }} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="disk" recyclingKey={item.thumb} />
                      {bookmarkedPages.has(item.n) && (
                        <View style={styles.thumbMark}>
                          <BookmarkIcon size={16} color={theme.accent} filled />
                        </View>
                      )}
                    </View>
                    <Text style={[styles.thumbNum, { color: current ? theme.primary : theme.muted }]}>{item.n}</Text>
                  </Pressable>
                );
              }}
            />
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  msg: { fontFamily: FONTS.body, fontSize: 17, marginBottom: 16, textAlign: 'center' },
  pill: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 999, borderWidth: 1 },
  pillText: { fontFamily: FONTS.bodyBold, fontSize: 15 },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingBottom: 6, gap: 2 },
  barBtn: { padding: 10 },
  barTitle: { fontFamily: FONTS.bodyBold, fontSize: 16.5 },
  barSub: { fontFamily: FONTS.body, fontSize: 12.5, opacity: 0.8 },
  bottomBar: { paddingHorizontal: 14, paddingTop: 8, gap: 8 },
  pagesRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 4 },
  pagesBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 5 },
  pageText: { fontFamily: FONTS.bodyMedium, fontSize: 13.5, lineHeight: 20 },
  track: { flex: 1, height: 4, borderRadius: 2, overflow: 'hidden' },
  rail: { alignItems: 'center', justifyContent: 'space-between', paddingLeft: 8 },
  railPages: { alignItems: 'center', paddingHorizontal: 8, paddingVertical: 2 },
  railText: { fontFamily: FONTS.bodyMedium, fontSize: 11.5, lineHeight: 16 },
  toast: { position: 'absolute', alignSelf: 'center', backgroundColor: 'rgba(0,0,0,0.78)', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999 },
  toastText: { color: '#fff', fontFamily: FONTS.bodyMedium, fontSize: 14.5 },
  gridHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingVertical: 14 },
  gridTitle: { fontFamily: FONTS.bodyBold, fontSize: 20 },
  thumbBox: { borderRadius: 4, overflow: 'hidden', backgroundColor: '#e8e2d6' },
  thumbMark: { position: 'absolute', top: 4, right: 4, backgroundColor: 'rgba(255,255,255,0.9)', borderRadius: 4, padding: 2 },
  thumbNum: { textAlign: 'center', fontFamily: FONTS.bodyMedium, fontSize: 13, marginTop: 6 },
});
