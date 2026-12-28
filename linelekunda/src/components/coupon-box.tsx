import { useMutation } from '@tanstack/react-query';
import { View } from 'react-native';

import { api, type RequestInput } from '@/api/client';

import { Button, Field, Notice } from './ui';

/** Apply only previews the discount. The server checks the coupon again when the booking arrives. */
export function CouponBox({ kind, value, onChange }: { kind: RequestInput['kind']; value: string; onChange: (v: string) => void }) {
  const check = useMutation({ networkMode: 'always', mutationFn: (code: string) => api.checkCoupon(code, kind) });
  return (
    <View style={{ gap: 8 }}>
      <Field
        label="Have a coupon? (optional)"
        icon="ticket-percent-outline"
        placeholder="Coupon code"
        value={value}
        onChangeText={(v) => {
          check.reset();
          onChange(v.toUpperCase());
        }}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={20}
      />
      {value.trim() && !check.data ? (
        <Button compact kind="secondary" title="Apply Coupon" busy={check.isPending} onPress={() => check.mutate(value.trim())} />
      ) : null}
      {check.data ? <Notice tone="success" text={`${check.data.discount}. We will take it off your bill.`} /> : null}
      {check.error ? <Notice text={check.error.message} /> : null}
    </View>
  );
}
