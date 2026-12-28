import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Share, View } from 'react-native';

import { api } from '@/api/client';
import { FormScreen } from '@/components/form-screen';
import { Button, Card, Field, Notice, Text } from '@/components/ui';
import { colors } from '@/theme';

const Count = ({ label, value }: { label: string; value: number }) => (
  <View style={{ flex: 1, gap: 2 }}>
    <Text v="title">{value}</Text>
    <Text v="small">{label}</Text>
  </View>
);

export default function Refer() {
  const qc = useQueryClient();
  const { data, error } = useQuery({ queryKey: ['referral'], queryFn: api.referral });
  const [code, setCode] = useState('');
  const enter = useMutation({
    networkMode: 'always',
    mutationFn: () => api.enterReferral(code.trim()),
    onSuccess: () => {
      for (const key of ['referral', 'coupons']) void qc.invalidateQueries({ queryKey: [key] });
    },
  });
  const share = () => {
    if (!data) return;
    const message = `Join me on Linelekunda for doctor visits, checkups and home care. After signing in, open Profile > Refer & Earn and enter my code ${data.code} to get ₹${data.bonus_friend} off.`;
    Share.share({ message }).catch(() => {});
  };
  return (
    <FormScreen pill="INVITE FRIENDS" title="Refer & Earn" subtitle="A bonus for you and your friend" icon="gift-outline">
      {error && !data ? <Notice text={error.message} /> : null}
      {data ? (
        <>
          <Card style={{ gap: 14 }}>
            <Text v="small">Your code</Text>
            <Text v="title" color={colors.action} selectable style={{ letterSpacing: 2 }}>{data.code}</Text>
            <Text>
              Your friend gets ₹{data.bonus_friend} off when they enter this code. You get ₹{data.bonus_referrer} off after their first booking is completed.
            </Text>
            <Button title="Share My Code" icon="share-variant" onPress={share} />
            <Text v="small">Bonuses are coupons taken off your bill. Ambulance requests do not count.</Text>
          </Card>
          <Card style={{ flexDirection: 'row', gap: 12 }}>
            <Count label="Friends joined" value={data.joined} />
            <Count label="Bonuses earned" value={data.rewarded} />
          </Card>
          {enter.data ? (
            <Notice tone="success" text={`${enter.data.discount} added. Your code ${enter.data.code} is saved in My Coupons.`} />
          ) : data.can_enter_code ? (
            <Card style={{ gap: 12 }}>
              <Text v="subheading">Did a friend invite you?</Text>
              <Field label="Friend’s code" icon="gift-outline" value={code} onChangeText={(v) => setCode(v.toUpperCase())} autoCapitalize="characters" autoCorrect={false} maxLength={12} />
              {enter.error ? <Notice text={enter.error.message} /> : null}
              <Button title="Get My Bonus" busy={enter.isPending} disabled={!code.trim()} onPress={() => enter.mutate()} />
            </Card>
          ) : null}
        </>
      ) : null}
    </FormScreen>
  );
}
