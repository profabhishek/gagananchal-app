import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSettings } from '@/lib/settings';
import { FONTS } from '@/lib/themes';

import { CheckIcon, SearchIcon } from './icons';

export type SelectOption = { value: string; label: string; hint?: string };

/** Bottom sheet for choosing one text option, with an optional search box (used for countries). */
export function SelectSheet(props: {
  visible: boolean;
  title: string;
  options: SelectOption[];
  selected: string;
  onSelect: (value: string) => void;
  onClose: () => void;
  searchPlaceholder?: string;
}) {
  const { theme } = useSettings();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? props.options.filter((o) => `${o.label} ${o.hint ?? ''}`.toLowerCase().includes(q)) : props.options;
  }, [props.options, query]);

  const close = () => {
    setQuery('');
    props.onClose();
  };

  return (
    <Modal visible={props.visible} transparent animationType="slide" onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close} accessibilityLabel="Close" />
      <View style={[styles.sheet, { backgroundColor: theme.surface, paddingBottom: insets.bottom + 12 }]}>
        <View style={[styles.handle, { backgroundColor: theme.line }]} />
        <Text style={[styles.title, { color: theme.ink }]}>{props.title}</Text>
        {props.searchPlaceholder && (
          <View style={[styles.search, { borderColor: theme.line, backgroundColor: theme.bg }]}>
            <SearchIcon color={theme.muted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={props.searchPlaceholder}
              placeholderTextColor={theme.muted}
              style={[styles.searchInput, { color: theme.ink }]}
              autoCorrect={false}
            />
          </View>
        )}
        <FlatList
          style={{ maxHeight: 440 }}
          data={shown}
          keyExtractor={(o) => o.value}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={20}
          renderItem={({ item: o }) => {
            const active = o.value === props.selected;
            return (
              <Pressable
                onPress={() => {
                  props.onSelect(o.value);
                  close();
                }}
                style={[styles.row, { borderBottomColor: theme.line }]}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.rowText, { color: active ? theme.primary : theme.ink, fontFamily: active ? FONTS.bodyBold : FONTS.body }]}>{o.label}</Text>
                {!!o.hint && <Text style={[styles.hint, { color: theme.muted }]}>{o.hint}</Text>}
                {active && <CheckIcon color={theme.primary} />}
              </Pressable>
            );
          }}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 20, paddingTop: 10 },
  handle: { alignSelf: 'center', width: 42, height: 5, borderRadius: 3, marginBottom: 12 },
  title: { fontFamily: FONTS.bodyBold, fontSize: 18, marginBottom: 8 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, height: 44, marginBottom: 6 },
  searchInput: { flex: 1, fontFamily: FONTS.body, fontSize: 16, paddingVertical: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 13, borderBottomWidth: StyleSheet.hairlineWidth },
  rowText: { flex: 1, fontSize: 16.5 },
  hint: { fontFamily: FONTS.body, fontSize: 14 },
});
