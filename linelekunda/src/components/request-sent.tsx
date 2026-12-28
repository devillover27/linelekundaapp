import { router } from 'expo-router';

import type { ServiceRequest } from '@/api/client';
import { colors } from '@/theme';

import { Button, Card, IconTile, Notice, Text } from './ui';

type Props = { request?: ServiceRequest | null; waiting?: boolean; text: string; /** What the patient typed. */ coupon?: string };

export function RequestSent({ request, waiting, text, coupon }: Props) {
  const code = request?.code;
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
      {coupon?.trim() ? (
        waiting ? (
          <Notice tone="info" text="Your coupon will be checked when this is sent." />
        ) : request?.discount ? (
          <Notice tone="success" text={`Coupon ${request.coupon_code}: ${request.discount}. Taken off your bill.`} />
        ) : (
          <Notice tone="warning" text="Your booking is made, but the coupon could not be applied. See Notifications for the reason." />
        )
      ) : null}
      <Button title="See My Bookings" onPress={() => router.dismissTo('/bookings')} style={{ alignSelf: 'stretch' }} />
    </Card>
  );
}
