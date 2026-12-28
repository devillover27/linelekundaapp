import { View } from 'react-native';

import type { Banner } from '@/api/client';
import { colors, radius } from '@/theme';

import { Text } from './ui';

/** Admins write this text in the dashboard, under Home Banner. */
export const HomeBanner = ({ banner: b }: { banner: Banner }) => (
  <View style={{ backgroundColor: colors.navy, borderRadius: radius.card, padding: 18, gap: 10 }}>
    {b.tag || b.note ? (
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        {b.tag ? (
          <View style={{ flexShrink: 1, backgroundColor: colors.action, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 }}>
            <Text v="label" color={colors.white} style={{ fontSize: 10.5, lineHeight: 14 }}>{b.tag}</Text>
          </View>
        ) : null}
        {b.note ? <Text v="small" color="#93C5FD" style={{ flexShrink: 1 }}>{b.note}</Text> : null}
      </View>
    ) : null}
    <Text v="heading" color={colors.white}>{b.title}</Text>
    {b.body ? <Text color="#CBD5E1">{b.body}</Text> : null}
  </View>
);
