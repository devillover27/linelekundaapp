import { TextInput, View } from 'react-native';

import { colors, fonts, radius } from '@/theme';

import { Icon } from './ui';

export const SearchBox = (p: { value: string; onChange: (v: string) => void; placeholder: string; bg?: string }) => (
  <View
    style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 48, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: p.bg ?? colors.card }}>
    <Icon name="magnify" color={colors.muted} />
    <TextInput
      accessibilityLabel={p.placeholder}
      placeholder={p.placeholder}
      placeholderTextColor={colors.muted}
      value={p.value}
      onChangeText={p.onChange}
      returnKeyType="search"
      style={{ flex: 1, minWidth: 0, fontFamily: fonts.body, fontSize: 14, color: colors.text, outlineColor: 'transparent' }}
    />
  </View>
);
