import { Image } from 'expo-image';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, useWindowDimensions, View } from 'react-native';

import { BrandBar } from '@/components/brand-bar';
import { BookmarkIcon, CheckIcon, ChevronRight, CommentIcon, PenIcon, PinIcon, ProfileIcon } from '@/components/icons';
import { OrnamentBand } from '@/components/ornament';
import { LOGIN_REQUIRED, useAuth } from '@/lib/auth';
import { ACCOUNT_DELETION_URL, APP_VERSION, ICCR_URL, MEA_URL, PRIVACY_URL, WEBSITE_URL } from '@/lib/config';
import { ApiError } from '@/lib/http';
import { disablePush, enablePush, pushAllowed } from '@/lib/notifications';
import { useSettings } from '@/lib/settings';
import { FONTS, THEME_ORDER, THEMES } from '@/lib/themes';

export default function ProfileScreen() {
  const { theme, t, lang, settings, update } = useSettings();
  const auth = useAuth();
  const { width } = useWindowDimensions();
  const [pushNote, setPushNote] = useState<string | null>(null);
  const cardW = Math.floor((Math.min(width, 640) - 16 * 2 - 12) / 2);

  // The switch is on only when the phone allows notifications too; checked again on return from phone Settings.
  const [allowed, setAllowed] = useState(false);
  useEffect(() => {
    const check = () => pushAllowed().then(setAllowed, () => {});
    check();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    return () => sub.remove();
  }, []);

  const onToggleNotifications = async (on: boolean) => {
    update({ notifications: on });
    setPushNote(null);
    if (on) {
      const r = await enablePush(lang, auth.token, true);
      setAllowed(await pushAllowed().catch(() => false));
      if (r === 'denied') setPushNote(t('notificationsDenied'));
    } else {
      await disablePush(lang, auth.token);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <BrandBar>
        <Text style={[styles.title, { color: theme.primary, fontFamily: theme.titleFont }]}>{t('tabProfile')}</Text>
      </BrandBar>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32, maxWidth: 680, width: '100%', alignSelf: 'center' }}>
        {auth.user ? <AccountCard /> : !LOGIN_REQUIRED ? (
          <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.line, borderRadius: theme.radius }]}>
            <Text style={[styles.rowText, { color: theme.muted }]}>{t('noLoginIos')}</Text>
            <Pressable onPress={() => router.push('/login')} style={[styles.smallBtn, { backgroundColor: theme.primary, alignSelf: 'flex-start', marginTop: 12 }]} accessibilityRole="button">
              <Text style={{ color: theme.onPrimary, fontFamily: FONTS.bodyBold }}>{t('login')}</Text>
            </Pressable>
          </View>
        ) : null}

        <Pressable
          onPress={() => router.push('/bookmarks')}
          style={[styles.navRow, { backgroundColor: theme.surface, borderColor: theme.line, borderRadius: theme.radius }]}
          accessibilityRole="button"
        >
          <BookmarkIcon color={theme.primary} />
          <Text style={[styles.navText, { color: theme.ink }]}>{t('bookmarks')}</Text>
          <ChevronRight color={theme.muted} />
        </Pressable>
        <Pressable
          onPress={() => router.push('/feedback')}
          style={[styles.navRow, { backgroundColor: theme.surface, borderColor: theme.line, borderRadius: theme.radius, marginTop: 10 }]}
          accessibilityRole="button"
        >
          <CommentIcon color={theme.primary} />
          <Text style={[styles.navText, { color: theme.ink }]}>{t('feedbackHeading')}</Text>
          <ChevronRight color={theme.muted} />
        </Pressable>
        {!!auth.token &&
          (['my-entries', 'blocked'] as const).map((r) => (
            <Pressable
              key={r}
              onPress={() => router.push(`/${r}`)}
              style={[styles.navRow, { backgroundColor: theme.surface, borderColor: theme.line, borderRadius: theme.radius, marginTop: 10 }]}
              accessibilityRole="button"
            >
              {r === 'my-entries' ? <PenIcon color={theme.primary} /> : <ProfileIcon color={theme.primary} />}
              <Text style={[styles.navText, { color: theme.ink }]}>{t(r === 'my-entries' ? 'mySubmissions' : 'blockedReaders')}</Text>
              <ChevronRight color={theme.muted} />
            </Pressable>
          ))}

        <Text style={[styles.section, { color: theme.ink }]}>{t('theme')}</Text>
        <View style={styles.themeGrid}>
          {THEME_ORDER.map((id) => {
            const th = THEMES[id];
            const active = settings.theme === id;
            return (
              <Pressable
                key={id}
                onPress={() => update({ theme: id })}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={th.name[lang]}
                style={[styles.themeCard, { width: cardW, backgroundColor: th.bg, borderColor: active ? th.primary : th.line, borderWidth: active ? 2.5 : 1, borderRadius: th.radius + 4 }]}
              >
                <Text style={[styles.themeBrand, { color: th.primary, fontFamily: th.titleFont }]}>गगनांचल</Text>
                <OrnamentBand theme={th} height={14} />
                <View style={styles.swatches}>
                  {[th.primary, th.accent, th.accent2, th.readerBg].map((c, i) => (
                    <View key={i} style={[styles.swatch, { backgroundColor: c, borderColor: th.line }]} />
                  ))}
                </View>
                <View style={styles.themeFooter}>
                  <Text style={[styles.themeName, { color: th.ink }]}>{th.name[lang]}</Text>
                  {active && (
                    <View style={[styles.check, { backgroundColor: th.primary }]}>
                      <CheckIcon size={14} color={th.onPrimary} />
                    </View>
                  )}
                </View>
              </Pressable>
            );
          })}
        </View>

        <Text style={[styles.section, { color: theme.ink }]}>{t('language')}</Text>
        <View style={[styles.segment, { borderColor: theme.line, backgroundColor: theme.surface }]}>
          {(['hi', 'en'] as const).map((l) => {
            const active = settings.lang === l;
            return (
              <Pressable
                key={l}
                onPress={() => update({ lang: l })}
                style={[styles.segmentBtn, active && { backgroundColor: theme.primary }]}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.segmentText, { color: active ? theme.onPrimary : theme.ink }]}>{l === 'hi' ? 'हिंदी' : 'English'}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={[styles.section, { color: theme.ink }]}>{t('notifications')}</Text>
        <View style={[styles.row, { backgroundColor: theme.surface, borderColor: theme.line, borderRadius: theme.radius }]}>
          <Text style={[styles.rowText, { color: theme.ink, flex: 1 }]}>{t('notificationsHint')}</Text>
          <Switch
            value={settings.notifications && allowed}
            onValueChange={onToggleNotifications}
            trackColor={{ true: theme.primary, false: theme.line }}
            thumbColor="#fff"
            accessibilityLabel={t('notifications')}
          />
        </View>
        {pushNote && <Text style={[styles.note, { color: theme.primary }]}>{pushNote}</Text>}

        <Text style={[styles.section, { color: theme.ink }]}>{t('about')}</Text>
        <View style={[styles.about, { backgroundColor: theme.surface, borderColor: theme.line, borderRadius: theme.radius }]}>
          <Text style={[styles.aboutTitle, { color: theme.primary, fontFamily: theme.titleFont }]}>गगनांचल</Text>
          <Text style={[styles.rowText, { color: theme.muted }]}>{t('publisher')}</Text>
          <View style={{ marginVertical: 10 }}>
            <OrnamentBand theme={theme} height={12} />
          </View>
          <LinkRow label={t('website')} url={WEBSITE_URL} />
          <LinkRow label={t('iccrWebsite')} url={ICCR_URL} />
          <LinkRow label={t('meaWebsite')} url={MEA_URL} />
          <LinkRow label={t('privacy')} url={PRIVACY_URL} />
          <LinkRow label={t('accountDeletionPage')} url={ACCOUNT_DELETION_URL} />
          <Text style={[styles.version, { color: theme.muted }]}>
            {t('version')} {APP_VERSION}
          </Text>
        </View>

        {!!auth.token && <AccountActions />}
      </ScrollView>
    </View>
  );
}

function AccountCard() {
  const { theme, t } = useSettings();
  const { user, updateName } = useAuth();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!user) return null;

  const initials = (user.name || user.email || '').trim().charAt(0).toUpperCase();
  const place = [user.city, user.state, user.country].filter(Boolean).join(', ');

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await updateName(name.trim());
      setEditing(false);
    } catch (e) {
      setError(e instanceof ApiError ? Object.values(e.errors)[0] || (e.offline ? t('noInternet') : e.message) : t('somethingWrong'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.line, borderRadius: theme.radius }]}>
      <View style={styles.accountRow}>
        {user.avatar_url ? (
          <Image source={{ uri: user.avatar_url }} style={styles.avatar} cachePolicy="disk" />
        ) : (
          <View style={[styles.avatar, { backgroundColor: theme.primary, alignItems: 'center', justifyContent: 'center' }]}>
            {initials ? <Text style={{ color: theme.onPrimary, fontFamily: FONTS.bodyBold, fontSize: 22 }}>{initials}</Text> : <ProfileIcon color={theme.onPrimary} size={28} />}
          </View>
        )}
        <View style={{ flex: 1 }}>
          {editing ? (
            <TextInput
              value={name}
              onChangeText={setName}
              autoFocus
              maxLength={100}
              placeholder={t('yourName')}
              placeholderTextColor={theme.muted}
              style={[styles.nameInput, { color: theme.ink, borderColor: theme.line }]}
              onSubmitEditing={save}
              returnKeyType="done"
            />
          ) : (
            <Text style={[styles.name, { color: user.name ? theme.ink : theme.muted }]} numberOfLines={1}>
              {user.name || t('addName')}
            </Text>
          )}
          {!!user.email && <Text style={[styles.meta, { color: theme.muted }]}>{user.email}</Text>}
          {!!user.phone && <Text style={[styles.meta, { color: theme.muted }]}>{user.phone}</Text>}
          <Text style={[styles.meta, { color: theme.muted }]}>
            {t('loggedInWith')} {t(user.login_method === 'google' ? 'google' : user.login_method === 'email' ? 'emailOtp' : 'mobileOtp')}
          </Text>
        </View>
        {!editing ? (
          <Pressable
            onPress={() => {
              setName(user.name ?? '');
              setEditing(true);
            }}
            hitSlop={8}
            accessibilityRole="button"
          >
            <Text style={[styles.linkText, { color: theme.primary }]}>{t('edit')}</Text>
          </Pressable>
        ) : null}
      </View>
      {editing && (
        <View style={styles.editRow}>
          <Pressable onPress={() => setEditing(false)} hitSlop={8} accessibilityRole="button">
            <Text style={[styles.linkText, { color: theme.muted }]}>{t('cancel')}</Text>
          </Pressable>
          <Pressable onPress={save} disabled={busy || name.trim().length < 2} style={[styles.smallBtn, { backgroundColor: theme.primary, opacity: name.trim().length < 2 ? 0.5 : 1 }]} accessibilityRole="button">
            {busy ? <ActivityIndicator color={theme.onPrimary} size="small" /> : <Text style={{ color: theme.onPrimary, fontFamily: FONTS.bodyBold }}>{t('save')}</Text>}
          </Pressable>
        </View>
      )}
      {!!error && <Text style={[styles.note, { color: theme.primary }]}>{error}</Text>}
      {!!place && (
        <View style={[styles.placeRow, { borderTopColor: theme.line }]}>
          <PinIcon color={theme.accent} />
          <Text style={[styles.meta, { color: theme.ink, flex: 1 }]}>
            {t('yourLocation')}: {place}
          </Text>
        </View>
      )}
    </View>
  );
}

function AccountActions() {
  const { theme, t } = useSettings();
  const { logout, deleteAccount } = useAuth();
  const [busy, setBusy] = useState<'logout' | 'delete' | null>(null);

  const confirmLogout = () =>
    Alert.alert(t('logout'), t('logoutConfirm'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('logout'),
        onPress: async () => {
          setBusy('logout');
          await logout();
        },
      },
    ]);

  const confirmDelete = () =>
    Alert.alert(t('deleteConfirmTitle'), t('deleteConfirm'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('delete'),
        style: 'destructive',
        onPress: async () => {
          setBusy('delete');
          try {
            await deleteAccount();
            Alert.alert(t('accountDeleted'));
          } catch (e) {
            setBusy(null);
            Alert.alert(e instanceof ApiError && e.offline ? t('noInternet') : t('somethingWrong'));
          }
        },
      },
    ]);

  return (
    <View style={{ marginTop: 26, gap: 12 }}>
      <Pressable onPress={confirmLogout} disabled={!!busy} style={[styles.outlineBtn, { borderColor: theme.primary }]} accessibilityRole="button">
        {busy === 'logout' ? <ActivityIndicator color={theme.primary} /> : <Text style={[styles.outlineText, { color: theme.primary }]}>{t('logout')}</Text>}
      </Pressable>
      <Pressable onPress={confirmDelete} disabled={!!busy} style={styles.deleteBtn} accessibilityRole="button">
        {busy === 'delete' ? <ActivityIndicator color="#B3261E" /> : <Text style={styles.deleteText}>{t('deleteAccount')}</Text>}
      </Pressable>
    </View>
  );
}

function LinkRow({ label, url }: { label: string; url: string }) {
  const { theme } = useSettings();
  return (
    <Pressable onPress={() => Linking.openURL(url)} style={styles.linkRow} accessibilityRole="link">
      <Text style={[styles.rowText, { color: theme.primary, textDecorationLine: 'underline' }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 28, lineHeight: 44, textAlign: 'center' },
  section: { fontFamily: FONTS.bodyBold, fontSize: 18, marginTop: 22, marginBottom: 10 },
  card: { padding: 14, borderWidth: 1, marginBottom: 12 },
  accountRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { width: 56, height: 56, borderRadius: 28 },
  name: { fontFamily: FONTS.bodyBold, fontSize: 18 },
  nameInput: { fontFamily: FONTS.bodyMedium, fontSize: 17, borderBottomWidth: 1, paddingVertical: 4 },
  meta: { fontFamily: FONTS.body, fontSize: 14.5 },
  editRow: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 18, marginTop: 10 },
  smallBtn: { paddingHorizontal: 18, height: 36, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  linkText: { fontFamily: FONTS.bodyBold, fontSize: 15 },
  placeRow: { flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, marginTop: 12, paddingTop: 10 },
  navRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderWidth: 1 },
  navText: { flex: 1, fontFamily: FONTS.bodyBold, fontSize: 16 },
  themeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  themeCard: { padding: 12, overflow: 'hidden' },
  themeBrand: { fontSize: 24, lineHeight: 38 },
  swatches: { flexDirection: 'row', gap: 6, marginTop: 10 },
  swatch: { width: 20, height: 20, borderRadius: 10, borderWidth: 1 },
  themeFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  themeName: { fontFamily: FONTS.bodyBold, fontSize: 15.5 },
  check: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  segment: { flexDirection: 'row', borderWidth: 1, borderRadius: 999, padding: 4 },
  segmentBtn: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 999 },
  segmentText: { fontFamily: FONTS.bodyBold, fontSize: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderWidth: 1 },
  rowText: { fontFamily: FONTS.body, fontSize: 15.5 },
  note: { fontFamily: FONTS.body, fontSize: 14, marginTop: 8 },
  about: { padding: 16, borderWidth: 1 },
  aboutTitle: { fontSize: 26, lineHeight: 40 },
  linkRow: { paddingVertical: 8 },
  version: { fontFamily: FONTS.body, fontSize: 13, marginTop: 10 },
  outlineBtn: { height: 50, borderRadius: 999, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  outlineText: { fontFamily: FONTS.bodyBold, fontSize: 16 },
  deleteBtn: { height: 46, alignItems: 'center', justifyContent: 'center' },
  deleteText: { fontFamily: FONTS.bodyBold, fontSize: 15, color: '#B3261E' },
});
