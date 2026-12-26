import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '@/theme';

import { Text } from './ui';

export function TabScreen(p: { title: string; header?: ReactNode; children: ReactNode; refreshing?: boolean; onRefresh?: () => void }) {
  const { top } = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar style="dark" />
      <View style={{ backgroundColor: colors.card, paddingTop: top + 14, paddingHorizontal: 16, paddingBottom: p.header ? 0 : 14, gap: 12 }}>
        <Text v="title" accessibilityRole="header">
          {p.title}
        </Text>
        {p.header}
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, gap: 14 }}
        refreshControl={p.onRefresh ? <RefreshControl refreshing={!!p.refreshing} onRefresh={p.onRefresh} /> : undefined}>
        {p.children}
      </ScrollView>
    </View>
  );
}
