import type { ErrorBoundaryProps } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { APP_VERSION } from '@/lib/config';

/** Used by the root and tab layouts. Plain styles only: settings and fonts may not be loaded when it shows. */
export function AppErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 28, backgroundColor: '#F3E8D3' }}>
      <Text style={{ fontSize: 20, fontWeight: '700', color: '#7A1F2B', textAlign: 'center' }}>यह पृष्ठ नहीं खुल सका{'\n'}This page could not be opened</Text>
      <Pressable onPress={retry} accessibilityRole="button" style={{ alignSelf: 'center', marginTop: 18, backgroundColor: '#7A1F2B', borderRadius: 999, paddingHorizontal: 24, paddingVertical: 12 }}>
        <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16 }}>फिर कोशिश करें · Try again</Text>
      </Pressable>
      <View style={{ marginTop: 26 }}>
        <Text selectable style={{ fontSize: 12, color: '#6B5B4B', textAlign: 'center' }}>
          v{APP_VERSION} · {error.message}
          {'\n'}
          {(error.stack ?? '').split('\n').slice(0, 4).join('\n')}
        </Text>
      </View>
    </ScrollView>
  );
}
