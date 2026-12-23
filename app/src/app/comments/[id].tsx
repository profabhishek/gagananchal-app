import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { errorText } from '@/components/form-ui';
import { MoreIcon } from '@/components/icons';
import { ScreenHeader } from '@/components/screen-header';
import { SelectSheet, type SelectOption } from '@/components/select-sheet';
import { useAuth } from '@/lib/auth';
import { ApiError } from '@/lib/http';
import { formatDate } from '@/lib/i18n';
import { useSettings } from '@/lib/settings';
import { REPORT_REASONS, social, type Comment, type ReportReason } from '@/lib/social';
import { FONTS } from '@/lib/themes';

const MAX = 1000;

/** Comments on an issue or Smriti entry: newest first, with reporting and blocking (required by both app stores). */
export default function CommentsScreen() {
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const { theme, t, lang } = useSettings();
  const { token, user, updateName } = useAuth();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<Comment[] | null>(null);
  const [more, setMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [menuFor, setMenuFor] = useState<Comment | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(
    () =>
      social.comments(id, token).then(
        (r) => {
          setItems(r.data);
          setMore(r.more);
          setLoadError(null);
        },
        (e: unknown) => setLoadError(errorText(e, t)),
      ),
    [id, token, t],
  );
  useEffect(() => {
    load();
  }, [load]);

  const loadMore = () => {
    const last = items?.[items.length - 1];
    if (!more || loadingMore || !last) return;
    setLoadingMore(true);
    social.comments(id, token, last.id).then(
      (r) => {
        setItems((l) => [...(l ?? []), ...r.data.filter((n) => !(l ?? []).some((o) => o.id === n.id))]);
        setMore(r.more);
        setLoadingMore(false);
      },
      () => setLoadingMore(false),
    );
  };

  const needsName = !!token && !user?.name;
  const send = async () => {
    const body = text.trim();
    if (!token || !body) return;
    if (needsName && name.trim().length < 2) {
      setError(t('enterName'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (needsName) await updateName(name.trim());
      const r = await social.add(id, body, token);
      setItems((l) => [r.comment, ...(l ?? [])]);
      setText('');
    } catch (e) {
      setError(e instanceof ApiError && e.code === 'not_allowed' ? t('commentNotAllowed') : errorText(e, t));
    } finally {
      setBusy(false);
    }
  };

  const menu: SelectOption[] = menuFor
    ? menuFor.mine
      ? [{ value: 'delete', label: t('deleteComment') }]
      : [...REPORT_REASONS.map((r) => ({ value: r, label: `${t('report')}: ${t(`report_${r}`)}` })), { value: 'block', label: t('blockReader') }]
    : [];

  const onMenu = async (value: string) => {
    const c = menuFor;
    if (!c) return;
    if (!token) {
      router.push('/login');
      return;
    }
    try {
      if (value === 'delete') {
        await social.remove(c.id, token);
        setItems((l) => (l ?? []).filter((x) => x.id !== c.id));
      } else if (value === 'block') {
        await social.block(c.user_id, token);
        setItems((l) => (l ?? []).filter((x) => x.user_id !== c.user_id));
        setNotice(t('readerBlocked'));
      } else {
        await social.report(c.id, value as ReportReason, token);
        setItems((l) => (l ?? []).filter((x) => x.id !== c.id)); // the reporter no longer sees it
        setNotice(t('reportThanks'));
      }
    } catch (e) {
      Alert.alert(errorText(e, t));
    }
  };

  const composer = (
    <View style={{ marginBottom: 8 }}>
      {token ? (
        <View style={[styles.composer, { backgroundColor: theme.surface, borderColor: theme.line, borderRadius: theme.radius + 2 }]}>
          {needsName && (
            <TextInput value={name} onChangeText={setName} placeholder={t('yourName')} placeholderTextColor={theme.muted} maxLength={100} style={[styles.nameInput, { color: theme.ink, borderBottomColor: theme.line }]} />
          )}
          <TextInput
            value={text}
            onChangeText={(v) => {
              setText(v);
              setError(null);
            }}
            placeholder={t('writeComment')}
            placeholderTextColor={theme.muted}
            multiline
            maxLength={MAX}
            textAlignVertical="top"
            style={[styles.input, { color: theme.ink }]}
            accessibilityLabel={t('writeComment')}
          />
          {!!error && <Text style={[styles.meta, { color: theme.primary }]}>{error}</Text>}
          <View style={styles.sendRow}>
            <Text style={[styles.rules, { color: theme.muted }]}>{t('commentRules')}</Text>
            <Pressable
              onPress={send}
              disabled={busy || !text.trim()}
              style={[styles.send, { backgroundColor: theme.primary, opacity: text.trim() ? 1 : 0.45 }]}
              accessibilityRole="button"
            >
              {busy ? <ActivityIndicator color={theme.onPrimary} size="small" /> : <Text style={[styles.sendText, { color: theme.onPrimary }]}>{t('post')}</Text>}
            </Pressable>
          </View>
        </View>
      ) : (
        <Pressable onPress={() => router.push('/login')} style={[styles.send, { backgroundColor: theme.primary, alignSelf: 'stretch', height: 48 }]} accessibilityRole="button">
          <Text style={[styles.sendText, { color: theme.onPrimary }]}>{t('loginToComment')}</Text>
        </Pressable>
      )}
      {!!notice && <Text style={[styles.meta, { color: theme.ink, marginTop: 10, textAlign: 'center' }]}>{notice}</Text>}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScreenHeader title={t('comments')} />
      <FlatList
        data={items ?? []}
        keyExtractor={(c) => String(c.id)}
        ListHeaderComponent={composer}
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24, maxWidth: 680, width: '100%', alignSelf: 'center' }}
        keyboardShouldPersistTaps="handled"
        onEndReached={loadMore}
        onEndReachedThreshold={0.4}
        ListEmptyComponent={
          items || loadError ? (
            <View style={{ alignItems: 'center', marginTop: 30, gap: 14 }}>
              <Text style={[styles.empty, { color: theme.muted }]}>{loadError ?? t('noComments')}</Text>
              {!!loadError && (
                <Pressable onPress={load} style={[styles.send, { backgroundColor: theme.primary }]} accessibilityRole="button">
                  <Text style={[styles.sendText, { color: theme.onPrimary }]}>{t('retry')}</Text>
                </Pressable>
              )}
            </View>
          ) : (
            <ActivityIndicator color={theme.primary} style={{ marginTop: 30 }} />
          )
        }
        ListFooterComponent={loadingMore ? <ActivityIndicator color={theme.primary} style={{ margin: 16 }} /> : undefined}
        renderItem={({ item: c }) => (
          <View style={[styles.comment, { borderBottomColor: theme.line }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.name, { color: theme.ink }]}>
                {c.name || t('reader')} <Text style={[styles.meta, { color: theme.muted }]}> {formatDate(c.created_at, lang)}</Text>
              </Text>
              <Text selectable style={[styles.body, { color: theme.ink }]}>
                {c.body}
              </Text>
            </View>
            <Pressable onPress={() => setMenuFor(c)} hitSlop={10} style={{ padding: 4 }} accessibilityRole="button" accessibilityLabel={t(c.mine ? 'deleteComment' : 'reportOrBlock')}>
              <MoreIcon color={theme.muted} />
            </Pressable>
          </View>
        )}
      />
      <SelectSheet visible={!!menuFor} title={t(menuFor?.mine ? 'comments' : 'reportOrBlock')} options={menu} selected="" onSelect={onMenu} onClose={() => setMenuFor(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  composer: { borderWidth: 1, padding: 12 },
  nameInput: { fontFamily: FONTS.bodyMedium, fontSize: 16, borderBottomWidth: 1, paddingVertical: 8, marginBottom: 6 },
  input: { fontFamily: FONTS.body, fontSize: 16.5, lineHeight: 24, minHeight: 72, maxHeight: 180, padding: 0 },
  sendRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10 },
  rules: { flex: 1, fontFamily: FONTS.body, fontSize: 12.5, lineHeight: 18 },
  send: { height: 40, borderRadius: 999, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center' },
  sendText: { fontFamily: FONTS.bodyBold, fontSize: 15.5 },
  comment: { flexDirection: 'row', gap: 8, paddingVertical: 14, borderBottomWidth: 1 },
  name: { fontFamily: FONTS.bodyBold, fontSize: 15.5 },
  meta: { fontFamily: FONTS.body, fontSize: 13.5, lineHeight: 20 },
  body: { fontFamily: FONTS.body, fontSize: 16.5, lineHeight: 25, marginTop: 2 },
  empty: { fontFamily: FONTS.body, fontSize: 16, textAlign: 'center' },
});
