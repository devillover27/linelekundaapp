import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { FormScreen } from '@/components/form-screen';
import { RequestSent } from '@/components/request-sent';
import { Button, Card, Field, Notice, Select, Text } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { useSubmitRequest } from '@/lib/use-submit-request';
import { contactErrors } from '@/lib/validate';

const WINDOWS = ['Morning (08:00 AM - 12:00 PM)', 'Afternoon (12:00 PM - 04:00 PM)', 'Evening (04:00 PM - 08:00 PM)'] as const;

export default function HomeCare() {
  const params = useLocalSearchParams<{ kind?: string }>();
  const { user } = useAuth();
  const [kind, setKind] = useState<'PHYSIO' | 'LAB'>(params.kind === 'LAB' ? 'LAB' : 'PHYSIO');
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [slot, setSlot] = useState<string>(WINDOWS[0]);
  const [address, setAddress] = useState(user?.address ?? '');
  const [tried, setTried] = useState(false);
  const submit = useSubmitRequest(kind === 'PHYSIO' ? 'Home Physiotherapy Session' : 'Home Lab Sample Pickup');
  const errors = { ...contactErrors(name, phone), address: address.trim() ? undefined : 'Enter the home address' };
  const send = () => {
    setTried(true);
    if (!errors.name && !errors.phone && !errors.address)
      submit.mutate({ kind, patient_name: name.trim(), phone: phone.trim(), visit_window: slot, address: address.trim() });
  };
  return (
    <FormScreen pill="HOME CARE SERVICES">
      {submit.data ? (
        <RequestSent waiting={submit.data.waiting} code={submit.data.request?.code} text={submit.data.waiting ? 'You are offline. We will send this request when your internet is back.' : 'Our admin team will assign your home visit and notify you.'} />
      ) : (
        <Card style={{ gap: 16 }}>
          <View>
            <Text v="heading" accessibilityRole="header">Request Home Care</Text>
            <Text v="small">Admin will send a certified specialist to your address.</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button compact style={{ flex: 1 }} icon="walk" title="Physiotherapy" kind={kind === 'PHYSIO' ? 'primary' : 'secondary'} onPress={() => setKind('PHYSIO')} />
            <Button compact style={{ flex: 1 }} icon="test-tube" title="Lab Pickup" kind={kind === 'LAB' ? 'primary' : 'secondary'} onPress={() => setKind('LAB')} />
          </View>
          <Field label="Patient Full Name" value={name} onChangeText={setName} error={tried ? errors.name : undefined} />
          <Field label="Phone Number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" error={tried ? errors.phone : undefined} />
          <Select label="Preferred Visit Window" value={slot} options={WINDOWS} onChange={setSlot} />
          <Field label="Home Visit Address" value={address} onChangeText={setAddress} multiline maxLength={2000} error={tried ? errors.address : undefined} />
          {submit.error ? <Notice text={submit.error.message} /> : null}
          <Button title="Submit Home Care Request" busy={submit.isPending} onPress={send} />
          <Text v="small" style={{ textAlign: 'center' }}>No payment required. Admin will assign your home visit.</Text>
        </Card>
      )}
    </FormScreen>
  );
}
