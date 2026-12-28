import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { TabScreen } from '@/components/tab-screen';
import { Button, Card, Divider, Icon, Notice, Text, type IconName } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { EMERGENCY_PHONE } from '@/lib/config';
import { useOutbox } from '@/lib/outbox';
import { colors } from '@/theme';

const Detail = ({ label, value }: { label: string; value: string }) => (
  <View style={{ flex: 1, gap: 2 }}>
    <Text v="small">{label}</Text>
    <Text v="label" color={value ? colors.text : colors.muted}>{value || 'Not added'}</Text>
  </View>
);
const Row = ({ icon, title, color = colors.text, onPress }: { icon: IconName; title: string; color?: string; onPress: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 }}>
    <Icon name={icon} color={color === colors.text ? colors.primary : color} />
    <Text v="label" color={color} style={{ flex: 1, fontSize: 14 }}>{title}</Text>
    <Icon name="chevron-right" color={colors.muted} />
  </Pressable>
);

export default function Profile() {
  const { user, signOut } = useAuth();
  const waiting = useOutbox().length;
  const [asking, setAsking] = useState(false);
  const leave = useMutation({ networkMode: 'always', mutationFn: signOut });
  if (!user) return null;
  return (
    <TabScreen title="Profile">
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: colors.action, alignItems: 'center', justifyContent: 'center' }}>
          <Text v="title" color={colors.white}>{(user.name || user.email || 'P')[0].toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text v="heading">{user.name || 'Add your name'}</Text>
          {user.email ? <Text v="small">{user.email}</Text> : null}
          {user.phone ? <Text v="small">{user.phone}</Text> : null}
        </View>
      </Card>
      <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text v="subheading">Medical & Contact Details</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Edit details" hitSlop={12} onPress={() => router.push('/edit-profile')}>
            <Text v="label" color={colors.action}>Edit</Text>
          </Pressable>
        </View>
        <Divider />
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Detail label="Blood Group" value={user.blood_group} />
          <Detail label="Age / Gender" value={[user.age != null ? `${user.age} yrs` : '', user.gender].filter(Boolean).join(' · ')} />
        </View>
        <Divider />
        <Detail label="Saved Home Visit Address" value={user.address} />
        <Divider />
        <Detail label="Emergency Contact" value={[user.emergency_name, user.emergency_phone].filter(Boolean).join(' · ')} />
      </Card>
      <View style={{ backgroundColor: colors.sky, borderRadius: 16, padding: 16, flexDirection: 'row', gap: 12 }}>
        <Icon name="shield-check-outline" color={colors.primary} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text v="subheading" color={colors.primary}>No in-app payments</Text>
          <Text>All appointments, checkups and emergency dispatches are managed by the Linelekunda admin team.</Text>
        </View>
      </View>
      <Card style={{ paddingVertical: 4 }}>
        <Row icon="file-document-outline" title="Request History" onPress={() => router.navigate('/bookings')} />
        <Divider />
        <Row icon="ticket-percent-outline" title="My Coupons" onPress={() => router.push('/coupons')} />
        <Divider />
        <Row icon="gift-outline" title="Refer & Earn" onPress={() => router.push('/refer')} />
        <Divider />
        <Row icon="phone-alert" title={`Emergency Call (${EMERGENCY_PHONE})`} color={colors.danger} onPress={() => void Linking.openURL(`tel:${EMERGENCY_PHONE}`)} />
        <Divider />
        <Row icon="logout" title="Sign Out" color={colors.danger} onPress={() => setAsking(true)} />
      </Card>
      {asking ? (
        <Notice text={waiting ? `${waiting} booking(s) have not been sent yet and will be lost. Sign out anyway?` : 'Sign out of this phone?'}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button compact kind="secondary" title="Stay" style={{ flex: 1 }} onPress={() => setAsking(false)} />
            <Button compact kind="danger" title="Sign out" busy={leave.isPending} style={{ flex: 1 }} onPress={() => leave.mutate()} />
          </View>
        </Notice>
      ) : null}
    </TabScreen>
  );
}
