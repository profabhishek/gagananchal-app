import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSettings } from '@/lib/settings';
import { FONTS } from '@/lib/themes';

import { CheckIcon } from './icons';

export type PickerOption = { value: number | null; label: string };

/** Bottom sheet for choosing a year or volume. */
export function PickerSheet(props: {
  visible: boolean;
  title: string;
  options: PickerOption[];
  selected: number | null;
  onSelect: (value: number | null) => void;
  onClose: () => void;
}) {
  const { theme } = useSettings();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={props.visible} transparent animationType="slide" onRequestClose={props.onClose}>
      <Pressable style={styles.backdrop} onPress={props.onClose} accessibilityLabel="Close" />
      <View style={[styles.sheet, { backgroundColor: theme.surface, paddingBottom: insets.bottom + 12 }]}>
        <View style={[styles.handle, { backgroundColor: theme.line }]} />
        <Text style={[styles.title, { color: theme.ink }]}>{props.title}</Text>
        <ScrollView style={{ maxHeight: 420 }}>
          {props.options.map((o) => {
            const active = o.value === props.selected;
            return (
              <Pressable
                key={String(o.value)}
                onPress={() => {
                  props.onSelect(o.value);
                  props.onClose();
                }}
                style={[styles.row, { borderBottomColor: theme.line }]}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.rowText, { color: active ? theme.primary : theme.ink, fontFamily: active ? FONTS.bodyBold : FONTS.body }]}>
                  {o.label}
                </Text>
                {active && <CheckIcon color={theme.primary} />}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 20, paddingTop: 10 },
  handle: { alignSelf: 'center', width: 42, height: 5, borderRadius: 3, marginBottom: 12 },
  title: { fontFamily: FONTS.bodyBold, fontSize: 18, marginBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  rowText: { fontSize: 17 },
});
