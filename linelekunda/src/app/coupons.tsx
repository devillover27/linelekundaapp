import { useQuery } from '@tanstack/react-query';
import { View } from 'react-native';

import { api, type MyCoupon } from '@/api/client';
import { FormScreen } from '@/components/form-screen';
import { Badge, Card, Empty, Notice, Text, type Tone } from '@/components/ui';
import { formatIst } from '@/lib/format';
import { colors } from '@/theme';

const states: Record<NonNullable<MyCoupon['state']>, { text: string; tone: Tone }> = {
  READY: { text: 'READY TO USE', tone: 'success' },
  USED: { text: 'USED', tone: 'neutral' },
  EXPIRED: { text: 'EXPIRED', tone: 'danger' },
};

export default function Coupons() {
  const { data, error } = useQuery({ queryKey: ['coupons'], queryFn: api.coupons });
  return (
    <FormScreen pill="YOUR OFFERS" title="My Coupons" subtitle="Enter the code when you book">
      {error && !data ? <Notice text={error.message} /> : null}
      {data && !data.length ? (
        <Card>
          <Empty icon="ticket-percent-outline" title="No coupons yet" text="Invite a friend from Refer & Earn to get one. Codes given by the clinic can be typed in while booking." />
        </Card>
      ) : null}
      {data?.map((c) => {
        const s = states[c.state ?? 'READY'];
        return (
          <Card key={c.code} style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <Text v="heading">{c.discount}</Text>
              <Badge text={s.text} tone={s.tone} />
            </View>
            <Text v="label" color={colors.action} selectable>{c.code}</Text>
            <Text>{c.description}</Text>
            {c.ends_at ? <Text v="small">Use before {formatIst(c.ends_at)}</Text> : null}
          </Card>
        );
      })}
    </FormScreen>
  );
}
