import * as Location from 'expo-location';
import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { NetworkError } from '@/api/client';
import { FormScreen } from '@/components/form-screen';
import { RequestSent } from '@/components/request-sent';
import { Button, Card, Field, Icon, IconTile, Notice, Text, type IconName } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { EMERGENCY_PHONE } from '@/lib/config';
import { useSubmitRequest } from '@/lib/use-submit-request';
import { contactErrors } from '@/lib/validate';
import { colors } from '@/theme';

const TYPES: [string, IconName][] = [
  ['General', 'medical-bag'], ['Accident', 'car-emergency'], ['Cardiac', 'heart-pulse'], ['Pregnancy', 'human-pregnant'],
  ['Burn', 'fire'], ['Injury', 'bandage'], ['Other', 'dots-horizontal'],
];
const Head = ({ icon, title, sub, danger }: { icon: IconName; title: string; sub: string; danger?: boolean }) => (
  <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
    <IconTile name={icon} color={danger ? colors.danger : colors.primary} bg={danger ? colors.dangerBg : colors.sky} />
    <View style={{ flex: 1 }}>
      <Text v="subheading">{title}</Text>
      <Text v="small">{sub}</Text>
    </View>
  </View>
);
const CallButton = () => (
  <Button kind="danger" icon="phone" title={`Call ${EMERGENCY_PHONE} now`} onPress={() => void Linking.openURL(`tel:${EMERGENCY_PHONE}`)} />
);

export default function Emergency() {
  const { user } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [type, setType] = useState('General');
  const [address, setAddress] = useState('');
  const [spot, setSpot] = useState<{ latitude: number; longitude: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [gpsNote, setGpsNote] = useState('');
  const [tried, setTried] = useState(false);
  const submit = useSubmitRequest('Emergency Ambulance');
  const errors = { ...contactErrors(name, phone), address: address.trim() ? undefined : 'Enter the pickup address' };

  const locate = async () => {
    setLocating(true);
    setGpsNote('');
    try {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (!granted) return setGpsNote('Location is turned off for this app. Please type the address.');
      const late = new Promise<never>((_, no) => setTimeout(() => no(new Error('timeout')), 12_000));
      const { coords } = await Promise.race([Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }), late]);
      setSpot({ latitude: coords.latitude, longitude: coords.longitude });
      const [place] = await Location.reverseGeocodeAsync(coords).catch(() => []);
      const line = place && (place.formattedAddress || [place.name, place.street, place.district, place.city, place.postalCode].filter(Boolean).join(', '));
      setAddress((old) => old.trim() || line || `GPS ${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`);
      setGpsNote('GPS location added. Check the address and add a floor or landmark.');
    } catch {
      setGpsNote('Could not find your location. Please type the address.');
    } finally {
      setLocating(false);
    }
  };
  const send = () => {
    setTried(true);
    if (!errors.name && !errors.phone && !errors.address)
      submit.mutate({ kind: 'AMBULANCE', patient_name: name.trim(), phone: phone.trim(), emergency_type: type, address: address.trim(), ...spot });
  };

  return (
    <FormScreen navy pill="24/7 DISPATCH" icon="ambulance" title="Emergency Ambulance" subtitle="Instant priority medical dispatch">
      {submit.data?.request ? (
        <>
          <RequestSent code={submit.data.request.code} text="Our dispatch team has your request. An ambulance is NOT on the way until the status says “On the way”." />
          <CallButton />
        </>
      ) : (
        <>
          <Card style={{ gap: 14 }}>
            <Head icon="account-outline" title="Patient & Caller Info" sub="Who needs immediate assistance?" />
            <Field label="Patient Full Name" icon="account-outline" value={name} onChangeText={setName} error={tried ? errors.name : undefined} />
            <Field label="Contact Mobile Number" icon="phone-outline" value={phone} onChangeText={setPhone} keyboardType="phone-pad" error={tried ? errors.phone : undefined} />
          </Card>
          <Card style={{ gap: 14 }}>
            <Head danger icon="alert-outline" title="Emergency Type" sub="Helps us prepare the right medical unit" />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {TYPES.map(([t, icon]) => {
                const on = t === type;
                return (
                  <Pressable key={t} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={t} onPress={() => setType(t)}
                    style={{ flexDirection: 'row', gap: 6, alignItems: 'center', minHeight: 42, paddingHorizontal: 13, borderRadius: 10, borderWidth: 1, borderColor: on ? colors.action : colors.border, backgroundColor: on ? colors.action : colors.field }}>
                    <Icon name={icon} size={16} color={on ? colors.white : colors.muted} />
                    <Text v="label" color={on ? colors.white : colors.text}>{t}</Text>
                  </Pressable>
                );
              })}
            </View>
          </Card>
          <Card style={{ gap: 14 }}>
            <Head icon="map-marker-outline" title="Pickup Location" sub="Where should the ambulance come?" />
            <Button compact kind="secondary" icon="crosshairs-gps" title="Use my current location" busy={locating} onPress={() => void locate()} />
            {gpsNote ? <Text v="small">{gpsNote}</Text> : null}
            <Field label="Complete Pickup Address" value={address} onChangeText={setAddress} multiline maxLength={2000} error={tried ? errors.address : undefined} />
          </Card>
          {submit.error ? (
            <Notice text={submit.error instanceof NetworkError ? 'We could not confirm your request. Do not wait for us. Call now.' : `Your request was NOT sent. ${submit.error.message}`}>
              <CallButton />
            </Notice>
          ) : null}
          <Button kind="danger" icon="ambulance" title={submit.error ? 'Try again' : 'Dispatch Ambulance Now'} busy={submit.isPending} onPress={send} />
          <Pressable accessibilityRole="button" hitSlop={8} onPress={() => void Linking.openURL(`tel:${EMERGENCY_PHONE}`)}>
            <Text v="label" color={colors.danger} style={{ textAlign: 'center' }}>Or call {EMERGENCY_PHONE}</Text>
          </Pressable>
        </>
      )}
    </FormScreen>
  );
}
