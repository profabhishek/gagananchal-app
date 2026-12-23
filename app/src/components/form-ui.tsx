import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { ApiError } from '@/lib/http';
import type { StringKey } from '@/lib/i18n';
import { useSettings } from '@/lib/settings';
import { FONTS, type Theme } from '@/lib/themes';

import { ChevronDown } from './icons';

/** Building blocks shared by the entry form and the scholars' form. */

export type Errors = Record<string, string>;

export function errorText(e: unknown, t: (k: StringKey) => string): string {
  if (e instanceof ApiError) {
    // the technical reason helps ICCR's IT staff; readers can ignore it
    if (e.offline) return `${t('noInternet')}\n\n(${e.message})`;
    return e.message || t('somethingWrong');
  }
  return t('somethingWrong');
}

export function fieldErrors(e: unknown, t: (k: StringKey) => string): Errors {
  if (e instanceof ApiError && Object.keys(e.errors).length) return e.errors;
  return { _form: errorText(e, t) };
}

export function inputStyle(theme: Theme, error: boolean) {
  return [formStyles.input, { color: theme.ink, borderColor: error ? theme.primary : theme.line, backgroundColor: theme.bg }];
}

export function Card({ theme, children }: { theme: Theme; children: ReactNode }) {
  return <View style={[formStyles.card, { backgroundColor: theme.surface, borderColor: theme.line, borderRadius: theme.radius + 2 }]}>{children}</View>;
}

export function Field(props: { theme: Theme; label: string; required?: boolean; error?: string; hint?: string; children: ReactNode }) {
  const { t } = useSettings();
  const { theme } = props;
  return (
    <View style={formStyles.field}>
      <Text style={[formStyles.label, { color: theme.ink }]}>
        {props.label}
        {props.required ? <Text style={{ color: theme.primary }}> *</Text> : <Text style={[formStyles.small, { color: theme.muted }]}> ({t('optional')})</Text>}
      </Text>
      {props.children}
      {!!props.hint && !props.error && <Text style={[formStyles.small, { color: theme.muted, marginTop: 4 }]}>{props.hint}</Text>}
      {!!props.error && <Text style={[formStyles.err, { color: theme.primary }]}>{props.error}</Text>}
    </View>
  );
}

export function SelectButton({ theme, value, placeholder, error, onPress }: { theme: Theme; value: string; placeholder: string; error: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[formStyles.select, { borderColor: error ? theme.primary : theme.line, backgroundColor: theme.bg }]} accessibilityRole="button">
      <Text style={[formStyles.inputText, { color: value ? theme.ink : theme.muted, flex: 1 }]} numberOfLines={1}>
        {value || placeholder}
      </Text>
      <ChevronDown color={theme.muted} />
    </Pressable>
  );
}

export function Row({ theme, label, value }: { theme: Theme; label: string; value: string }) {
  return (
    <View style={[formStyles.row, { borderBottomColor: theme.line }]}>
      <Text style={[formStyles.small, { color: theme.muted, width: 120 }]}>{label}</Text>
      <Text selectable style={[formStyles.inputText, { color: theme.ink, flex: 1 }]}>
        {value}
      </Text>
    </View>
  );
}

export function Button({ theme, label, onPress, busy, disabled }: { theme: Theme; label: string; onPress: () => void; busy?: boolean; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [formStyles.button, { backgroundColor: theme.primary, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 }]}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, busy: !!busy }}
    >
      {busy && <ActivityIndicator color={theme.onPrimary} style={{ marginRight: 8 }} />}
      <Text style={[formStyles.buttonText, { color: theme.onPrimary }]}>{label}</Text>
    </Pressable>
  );
}

export const formStyles = StyleSheet.create({
  title: { fontSize: 26, lineHeight: 42, textAlign: 'center' },
  intro: { fontFamily: FONTS.body, fontSize: 15, lineHeight: 22, textAlign: 'center', marginBottom: 14 },
  steps: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 14 },
  stepItem: { flex: 1, alignItems: 'center', gap: 4 },
  stepDot: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  stepNo: { fontFamily: FONTS.bodyBold, fontSize: 13 },
  stepLabel: { fontFamily: FONTS.bodyMedium, fontSize: 12.5 },
  lastBox: { borderWidth: 1, borderRadius: 10, padding: 12, marginBottom: 14, alignItems: 'center' },
  lastReg: { fontFamily: FONTS.bodyBold, fontSize: 18, letterSpacing: 1 },
  center: { alignItems: 'center', padding: 20 },
  card: { borderWidth: 1, padding: 16 },
  h2: { fontFamily: FONTS.bodyBold, fontSize: 20, marginVertical: 8 },
  lead: { fontFamily: FONTS.body, fontSize: 16, lineHeight: 23 },
  small: { fontFamily: FONTS.body, fontSize: 13.5, lineHeight: 19 },
  field: { marginBottom: 16 },
  label: { fontFamily: FONTS.bodyBold, fontSize: 15.5, marginBottom: 6 },
  input: { borderWidth: 1, borderRadius: 10, minHeight: 48, paddingHorizontal: 12, fontFamily: FONTS.body, fontSize: 16.5 },
  inputText: { fontFamily: FONTS.body, fontSize: 16 },
  err: { fontFamily: FONTS.bodyMedium, fontSize: 14, marginTop: 5 },
  alert: { fontFamily: FONTS.bodyMedium, fontSize: 14.5, borderWidth: 1, borderRadius: 10, padding: 10, marginBottom: 14 },
  captchaRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  captchaImg: { width: 194, height: 64, borderWidth: 1, borderRadius: 6, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: '#EEF2F9' },
  iconBtn: { width: 44, height: 44, borderWidth: 1, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  otp: { fontFamily: FONTS.bodyBold, fontSize: 26, letterSpacing: 12, textAlign: 'center', height: 58 },
  linkRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
  link: { fontFamily: FONTS.bodyBold, fontSize: 15 },
  verified: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 10, minHeight: 48, paddingHorizontal: 12 },
  badge: { fontFamily: FONTS.bodyBold, fontSize: 12.5 },
  mobileRow: { flexDirection: 'row', gap: 8 },
  codeBtn: { width: 112 },
  select: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 10, minHeight: 48, paddingHorizontal: 12 },
  fileRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 10, padding: 10, marginBottom: 8 },
  fileType: { fontFamily: FONTS.bodyBold, fontSize: 11, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, overflow: 'hidden' },
  addFile: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1.5, borderStyle: 'dashed', borderRadius: 10, height: 48 },
  declare: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', marginTop: 4 },
  checkbox: { width: 24, height: 24, borderRadius: 5, borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  declareText: { flex: 1, fontFamily: FONTS.body, fontSize: 15, lineHeight: 22 },
  button: { paddingHorizontal: 24, flexDirection: 'row', height: 52, borderRadius: 999, alignItems: 'center', justifyContent: 'center', marginTop: 20 },
  buttonText: { fontFamily: FONTS.bodyBold, fontSize: 17 },
  tick: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  regBox: { borderWidth: 2, borderStyle: 'dashed', borderRadius: 12, paddingHorizontal: 24, paddingVertical: 10, alignItems: 'center', marginVertical: 16 },
  regNo: { fontFamily: FONTS.bodyBold, fontSize: 24, letterSpacing: 1.5 },
  row: { flexDirection: 'row', paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth },
});
