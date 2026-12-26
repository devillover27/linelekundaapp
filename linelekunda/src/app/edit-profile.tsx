import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';

import { api, type User } from '@/api/client';
import { FormScreen, goBack } from '@/components/form-screen';
import { Button, Card, Field, Notice, Select } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { validName, validPhone } from '@/lib/validate';

const BLOOD = ['Not known', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const GENDER = ['Not given', 'Female', 'Male', 'Other'];

function Form({ user, onSaved }: { user: User; onSaved: (u: User) => void }) {
  const [f, setF] = useState({ ...user, age: user.age?.toString() ?? '', blood_group: user.blood_group || BLOOD[0], gender: user.gender || GENDER[0] });
  const [tried, setTried] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => setF((o) => ({ ...o, [k]: v }));
  const save = useMutation({
    networkMode: 'always',
    mutationFn: () =>
      api.updateMe({
        name: f.name.trim(), phone: f.phone.trim(), age: f.age ? Number(f.age) : null, address: f.address.trim(),
        blood_group: f.blood_group === BLOOD[0] ? '' : f.blood_group, gender: f.gender === GENDER[0] ? '' : f.gender,
        emergency_name: f.emergency_name.trim(), emergency_phone: f.emergency_phone.trim(),
      }),
    onSuccess: (u) => {
      onSaved(u);
      goBack();
    },
  });
  const optional = (p: string) => (!p.trim() || validPhone(p) ? undefined : 'Enter a valid phone number');
  const errors = {
    name: validName(f.name) ? undefined : 'Enter your name',
    phone: optional(f.phone),
    emergency: optional(f.emergency_phone),
    age: !f.age || Number(f.age) <= 130 ? undefined : 'Enter a valid age',
  };
  const e = tried ? errors : ({} as Partial<typeof errors>);
  return (
    <Card style={{ gap: 16 }}>
      <Field label="Full Name" value={f.name} onChangeText={set('name')} error={e.name} maxLength={120} />
      <Field label="Phone Number" value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" error={e.phone} />
      <Select label="Blood Group" value={f.blood_group} options={BLOOD} onChange={set('blood_group')} />
      <Field label="Age" value={f.age} onChangeText={(v) => set('age')(v.replace(/\D/g, '').slice(0, 3))} keyboardType="number-pad" error={e.age} />
      <Select label="Gender" value={f.gender} options={GENDER} onChange={set('gender')} />
      <Field label="Home Visit Address" value={f.address} onChangeText={set('address')} multiline maxLength={2000} />
      <Field label="Emergency Contact Name" value={f.emergency_name} onChangeText={set('emergency_name')} maxLength={120} />
      <Field label="Emergency Contact Phone" value={f.emergency_phone} onChangeText={set('emergency_phone')} keyboardType="phone-pad" error={e.emergency} />
      {save.error ? <Notice text={save.error.message} /> : null}
      <Button title="Save" busy={save.isPending} onPress={() => { setTried(true); if (!Object.values(errors).some(Boolean)) save.mutate(); }} />
    </Card>
  );
}

export default function EditProfile() {
  const { user, setUser } = useAuth();
  return (
    <FormScreen pill="YOUR DETAILS" title="Edit Profile" subtitle="Saved for faster booking">
      {user ? <Form user={user} onSaved={setUser} /> : null}
    </FormScreen>
  );
}
