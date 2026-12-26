import { useState } from 'react';
import { View } from 'react-native';

import { EmergencyBanner } from '@/components/emergency-banner';
import { FormScreen } from '@/components/form-screen';
import { RequestSent } from '@/components/request-sent';
import { Button, Card, Field, IconTile, Notice, Select, Text } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { useSubmitRequest } from '@/lib/use-submit-request';
import { contactErrors } from '@/lib/validate';
import { colors } from '@/theme';

const REASONS = ['General Fever / Cold & Flu', 'Body or Joint Pain', 'Stomach Problem', 'Skin Problem', 'Heart or Blood Pressure', 'Child Health', 'Women’s Health', 'Follow-up Visit', 'Other'] as const;

export default function BookDoctor() {
  const { user } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [reason, setReason] = useState<string>(REASONS[0]);
  const [symptoms, setSymptoms] = useState('');
  const [tried, setTried] = useState(false);
  const submit = useSubmitRequest('Doctor Consultation');
  const errors = contactErrors(name, phone);
  const send = () => {
    setTried(true);
    if (!errors.name && !errors.phone) submit.mutate({ kind: 'DOCTOR', patient_name: name.trim(), phone: phone.trim(), reason, symptoms: symptoms.trim() });
  };
  return (
    <FormScreen pill="LINELEKUNDA HEALTHCARE">
      {submit.data ? (
        <RequestSent waiting={submit.data.waiting} code={submit.data.request?.code} text={submit.data.waiting ? 'You are offline. We will send this booking when your internet is back.' : 'Our admin team will assign your doctor and time, then notify you.'} />
      ) : (
        <Card style={{ gap: 16 }}>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <IconTile name="stethoscope" color={colors.primary} bg={colors.sky} size={46} />
            <View style={{ flex: 1 }}>
              <Text v="heading" accessibilityRole="header">Book Doctor Appointment</Text>
              <Text v="small">Linelekunda Speciality Clinic</Text>
            </View>
          </View>
          <Field label="Patient Full Name" icon="account-outline" value={name} onChangeText={setName} error={tried ? errors.name : undefined} />
          <Field label="Phone Number" icon="phone-outline" value={phone} onChangeText={setPhone} keyboardType="phone-pad" error={tried ? errors.phone : undefined} />
          <Select label="Reason for Consultation" icon="clipboard-pulse-outline" value={reason} options={REASONS} onChange={setReason} />
          <Field label="Current Symptoms / Medical Condition" placeholder="For example: fever and body ache since yesterday" value={symptoms} onChangeText={setSymptoms} multiline maxLength={2000} />
          {submit.error ? <Notice text={submit.error.message} /> : null}
          <Button title="Confirm Doctor Appointment" busy={submit.isPending} onPress={send} />
          <Text v="small" style={{ textAlign: 'center' }}>No payment required. Admin will assign your doctor and slot.</Text>
        </Card>
      )}
      <EmergencyBanner />
    </FormScreen>
  );
}
