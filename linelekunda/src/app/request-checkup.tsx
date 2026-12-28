import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { api } from '@/api/client';
import { CouponBox } from '@/components/coupon-box';
import { DateTimeField } from '@/components/date-time-field';
import { FormScreen } from '@/components/form-screen';
import { RequestSent } from '@/components/request-sent';
import { Button, Card, Field, Notice, Text } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { useSubmitRequest } from '@/lib/use-submit-request';
import { useVisitTime } from '@/lib/use-visit-time';
import { contactErrors } from '@/lib/validate';
import { colors } from '@/theme';

export default function RequestCheckup() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { data } = useQuery({ queryKey: ['packages'], queryFn: api.packages });
  const pack = data?.find((p) => p.id === id);
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [coupon, setCoupon] = useState('');
  const visit = useVisitTime();
  const [tried, setTried] = useState(false);
  const submit = useSubmitRequest(pack?.title ?? 'Health Checkup');
  const errors = contactErrors(name, phone);
  const send = () => {
    setTried(true);
    const preferred_at = visit.check();
    if (!errors.name && !errors.phone && preferred_at) submit.mutate({ kind: 'PACKAGE', package_id: id, patient_name: name.trim(), phone: phone.trim(), preferred_at, coupon_code: coupon.trim() });
  };
  return (
    <FormScreen pill="HEALTH PACKAGES">
      {submit.data ? (
        <RequestSent waiting={submit.data.waiting} request={submit.data.request} coupon={coupon} text={submit.data.waiting ? 'You are offline. We will send this request when your internet is back.' : 'Our admin team will schedule your checkup and notify you.'} />
      ) : data && !pack ? (
        <Card><Text>This package is no longer available.</Text></Card>
      ) : (
        <Card style={{ gap: 16 }}>
          <Text v="heading" accessibilityRole="header">{pack?.title ?? 'Health Checkup'}</Text>
          <Text color={colors.muted}>{pack?.description}</Text>
          <Field label="Patient Full Name" icon="account-outline" value={name} onChangeText={setName} error={tried ? errors.name : undefined} />
          <Field label="Phone Number" icon="phone-outline" value={phone} onChangeText={setPhone} keyboardType="phone-pad" error={tried ? errors.phone : undefined} />
          <DateTimeField label="Preferred Date & Time" {...visit.field} />
          <CouponBox kind="PACKAGE" value={coupon} onChange={setCoupon} />
          {submit.error ? <Notice text={submit.error.message} /> : null}
          <Button title="Request Checkup" busy={submit.isPending} onPress={send} />
          <Text v="small" style={{ textAlign: 'center' }}>Pay at the clinic. Your coupon is applied to the bill. Admin will schedule your checkup.</Text>
        </Card>
      )}
    </FormScreen>
  );
}
