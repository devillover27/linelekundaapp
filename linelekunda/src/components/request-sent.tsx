import { router } from 'expo-router';

import { colors } from '@/theme';

import { Button, Card, IconTile, Text } from './ui';

export function RequestSent({ code, waiting, text }: { code?: string; waiting?: boolean; text: string }) {
  return (
    <Card style={{ alignItems: 'center', gap: 12, paddingVertical: 28 }}>
      <IconTile
        name={waiting ? 'cloud-clock-outline' : 'check-circle-outline'}
        color={waiting ? colors.warning : colors.success}
        bg={waiting ? colors.warningBg : colors.successBg}
        size={64}
      />
      <Text v="heading" accessibilityRole="header">
        {waiting ? 'Saved on your phone' : 'Request sent'}
      </Text>
      {code ? (
        <Text v="label" color={colors.action} selectable>
          {code}
        </Text>
      ) : null}
      <Text style={{ textAlign: 'center' }} color={colors.muted}>
        {text}
      </Text>
      <Button title="See My Bookings" onPress={() => router.dismissTo('/bookings')} style={{ alignSelf: 'stretch' }} />
    </Card>
  );
}
