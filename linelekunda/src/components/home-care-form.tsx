import { useState } from 'react';
import { View } from 'react-native';

import { CouponBox } from './coupon-box';
import { DateTimeField } from './date-time-field';
import { FormScreen } from './form-screen';
import { RequestSent } from './request-sent';
import { Button, Card, Field, Notice, Text } from './ui';
import { useAuth } from '@/lib/auth';
import { useSubmitRequest } from '@/lib/use-submit-request';
import { useVisitTime } from '@/lib/use-visit-time';
import { contactErrors } from '@/lib/validate';

const TEXT = {
  PHYSIO: {
    pill: 'PHYSIOTHERAPY',
    saved: 'Home Physiotherapy Session',
    title: 'Book Home Physiotherapy',
    sub: 'A certified physiotherapist will visit your address.',
    button: 'Request Physiotherapy',
  },
  LAB: {
    pill: 'LAB TESTS',
    saved: 'Home Lab Sample Pickup',
    title: 'Book a Lab Test',
    sub: 'Our team will collect your sample at your address.',
    button: 'Request Lab Pickup',
  },
} as const;

/** The physiotherapy and lab test pages ask for the same details, but each books only its own service. */
export function HomeCareForm({ kind }: { kind: keyof typeof TEXT }) {
  const t = TEXT[kind];
  const { user } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const visit = useVisitTime();
  const [address, setAddress] = useState(user?.address ?? '');
  const [coupon, setCoupon] = useState('');
  const [tried, setTried] = useState(false);
  const submit = useSubmitRequest(t.saved);
  const errors = { ...contactErrors(name, phone), address: address.trim() ? undefined : 'Enter the home address' };
  const send = () => {
    setTried(true);
    const preferred_at = visit.check();
    if (!errors.name && !errors.phone && !errors.address && preferred_at)
      submit.mutate({ kind, patient_name: name.trim(), phone: phone.trim(), preferred_at, address: address.trim(), coupon_code: coupon.trim() });
  };
  return (
    <FormScreen pill={t.pill}>
      {submit.data ? (
        <RequestSent waiting={submit.data.waiting} request={submit.data.request} coupon={coupon} text={submit.data.waiting ? 'You are offline. We will send this request when your internet is back.' : 'Our admin team will assign your home visit and notify you.'} />
      ) : (
        <Card style={{ gap: 16 }}>
          <View>
            <Text v="heading" accessibilityRole="header">{t.title}</Text>
            <Text v="small">{t.sub}</Text>
          </View>
          <Field label="Patient Full Name" value={name} onChangeText={setName} error={tried ? errors.name : undefined} />
          <Field label="Phone Number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" error={tried ? errors.phone : undefined} />
          <DateTimeField label="Preferred Date & Time" {...visit.field} />
          <Field label="Home Visit Address" value={address} onChangeText={setAddress} multiline maxLength={2000} error={tried ? errors.address : undefined} />
          <CouponBox kind={kind} value={coupon} onChange={setCoupon} />
          {submit.error ? <Notice text={submit.error.message} /> : null}
          <Button title={t.button} busy={submit.isPending} onPress={send} />
          <Text v="small" style={{ textAlign: 'center' }}>Pay at the clinic. Your coupon is applied to the bill. Admin will assign your home visit.</Text>
        </Card>
      )}
    </FormScreen>
  );
}
