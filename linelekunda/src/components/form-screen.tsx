import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, radius } from '@/theme';

import { Icon, Text, type IconName } from './ui';

export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** Coloured header with a back button and pill; the first card overlaps the header, as in the design. */
export function FormScreen(p: {
  pill: string;
  navy?: boolean;
  title?: string;
  subtitle?: string;
  icon?: IconName;
  children: ReactNode;
}) {
  const { top, bottom } = useSafeAreaInsets();
  const bg = p.navy ? colors.navy : colors.primary;
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar style="light" />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: bottom + 24 }}>
        <View style={{ backgroundColor: bg, paddingTop: top + 12, paddingHorizontal: 16, paddingBottom: 36, gap: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go back"
              hitSlop={8}
              onPress={goBack}
              style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="arrow-left" color={bg} />
            </Pressable>
            <View
              style={{ flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: p.navy ? 'rgba(255,255,255,0.16)' : colors.navy }}>
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#4ADE80' }} />
              <Text v="label" color={colors.white} style={{ fontSize: 10.5, lineHeight: 14, letterSpacing: 0.4 }}>
                {p.pill}
              </Text>
            </View>
          </View>
          {p.title ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              {p.icon ? (
                <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name={p.icon} color={colors.white} size={26} />
                </View>
              ) : null}
              <View style={{ flex: 1 }}>
                <Text v="title" color={colors.white}>
                  {p.title}
                </Text>
                <Text v="small" color="#CBD5E1">
                  {p.subtitle}
                </Text>
              </View>
            </View>
          ) : null}
        </View>
        <View style={{ marginTop: -24, paddingHorizontal: 16, gap: 14 }}>{p.children}</View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
