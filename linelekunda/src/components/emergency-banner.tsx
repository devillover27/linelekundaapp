import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { colors, radius } from '@/theme';

import { Icon, Text } from './ui';

export const EmergencyBanner = () => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel="Emergency ambulance"
    onPress={() => router.push('/emergency')}
    style={{ flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: colors.danger, borderRadius: radius.card, padding: 16 }}>
    <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' }}>
      <Icon name="ambulance" color={colors.white} size={22} />
    </View>
    <View style={{ flex: 1 }}>
      <Text v="label" color={colors.white} style={{ fontSize: 11 }}>
        24/7 EMERGENCY SUPPORT
      </Text>
      <Text v="subheading" color={colors.white}>
        Request an ambulance now
      </Text>
    </View>
    <Icon name="chevron-right" color={colors.white} />
  </Pressable>
);
