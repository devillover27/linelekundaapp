import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { api, type ServiceRequest } from '@/api/client';
import { TabScreen } from '@/components/tab-screen';
import { Badge, Button, Card, Divider, Empty, Icon, Notice, Text, type Tone } from '@/components/ui';
import { formatIst, placeOf } from '@/lib/format';
import { outbox, useOutbox, type Waiting } from '@/lib/outbox';
import { colors } from '@/theme';

const TABS = ['Upcoming', 'Completed', 'Cancelled'] as const;
const status: Record<ServiceRequest['status'], { badge: string; tone: Tone; approval: string; color: string }> = {
  PENDING: { badge: 'PENDING ADMIN', tone: 'warning', approval: 'In Review', color: colors.warning },
  CONFIRMED: { badge: 'CONFIRMED', tone: 'success', approval: 'Verified by Admin', color: colors.success },
  DISPATCHED: { badge: 'ON THE WAY', tone: 'info', approval: 'Dispatched', color: colors.primary },
  COMPLETED: { badge: 'COMPLETED', tone: 'neutral', approval: 'Completed', color: colors.muted },
  CANCELLED: { badge: 'CANCELLED', tone: 'danger', approval: 'Cancelled', color: colors.danger },
};
const assigneeLabel: Record<ServiceRequest['kind'], string> = {
  DOCTOR: 'Assigned Doctor', AMBULANCE: 'Assigned Unit', PACKAGE: 'Assigned Team', PHYSIO: 'Assigned Specialist', LAB: 'Assigned Specialist',
};

const Row = ({ icon, text }: { icon: 'calendar-blank-outline' | 'map-marker-outline'; text: string }) => (
  <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
    <Icon name={icon} size={16} color={colors.muted} />
    <Text color={colors.muted} style={{ flex: 1 }}>{text}</Text>
  </View>
);

function BookingCard({ r }: { r: ServiceRequest }) {
  const qc = useQueryClient();
  const [asking, setAsking] = useState(false);
  const cancel = useMutation({
    networkMode: 'always',
    mutationFn: () => api.cancelRequest(r.id),
    onSettled: () => Promise.all([qc.invalidateQueries({ queryKey: ['requests'] }), qc.invalidateQueries({ queryKey: ['coupons'] })]),
  });
  const s = status[r.status];
  const when = r.scheduled_at ? formatIst(r.scheduled_at) : r.kind === 'AMBULANCE' ? `Requested ${formatIst(r.created_at)}` : r.preferred_at ? `You asked for ${formatIst(r.preferred_at)}` : r.visit_window || 'Time not set yet';
  return (
    <Card style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <Text v="label" color={colors.action} selectable style={{ flexShrink: 1 }}>{r.code}</Text>
        <Badge text={s.badge} tone={s.tone} />
      </View>
      <Divider />
      <Text v="heading">{r.title}</Text>
      <Row icon="calendar-blank-outline" text={when} />
      <Row icon="map-marker-outline" text={placeOf(r)} />
      <Divider />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Text v="small">{assigneeLabel[r.kind]}</Text>
          <Text v="label">{r.assignee || (r.status === 'CANCELLED' ? 'None' : 'Being assigned')}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text v="small">Admin Approval</Text>
          <Text v="label" color={s.color}>{s.approval}</Text>
        </View>
      </View>
      {r.discount ? <Text v="label" color={colors.success}>{`Coupon ${r.coupon_code}: ${r.discount}`}</Text> : null}
      {cancel.error ? <Notice text={cancel.error.message} /> : null}
      {r.status === 'PENDING' || r.status === 'CONFIRMED' ? (
        asking ? (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button compact kind="secondary" title="Keep" style={{ flex: 1 }} onPress={() => setAsking(false)} />
            <Button compact kind="danger" title="Yes, cancel" busy={cancel.isPending} style={{ flex: 1 }} onPress={() => cancel.mutate()} />
          </View>
        ) : (
          <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setAsking(true)}>
            <Text v="label" color={colors.danger}>Cancel booking</Text>
          </Pressable>
        )
      ) : null}
    </Card>
  );
}

const WaitingCard = ({ w }: { w: Waiting }) => (
  <Card style={{ gap: 10 }}>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
      <Text v="label" color={colors.muted}>Not sent yet</Text>
      <Badge text={w.error ? 'NEEDS ATTENTION' : 'WAITING FOR INTERNET'} tone={w.error ? 'danger' : 'warning'} />
    </View>
    <Text v="heading">{w.title}</Text>
    <Text color={colors.muted}>{w.error ?? 'Saved on this phone. We will send it when you are back online.'}</Text>
    <Button compact kind="secondary" title="Remove" onPress={() => outbox.remove(w.body.client_id)} />
  </Card>
);

export default function Bookings() {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Upcoming');
  const waiting = useOutbox();
  const { data, error, isPending, isRefetching, refetch } = useQuery({ queryKey: ['requests'], queryFn: api.requests, refetchInterval: 15_000 });
  const list = (data ?? []).filter((r) => (r.status === 'COMPLETED' ? 'Completed' : r.status === 'CANCELLED' ? 'Cancelled' : 'Upcoming') === tab);
  const waitingHere = tab === 'Upcoming' ? waiting : [];
  return (
    <TabScreen
      title="My Bookings"
      refreshing={isRefetching}
      onRefresh={refetch}
      header={
        <View accessibilityRole="tablist" style={{ flexDirection: 'row' }}>
          {TABS.map((t) => (
            <Pressable key={t} accessibilityRole="tab" accessibilityState={{ selected: t === tab }} onPress={() => setTab(t)}
              style={{ flex: 1, alignItems: 'center', paddingVertical: 12, borderBottomWidth: 2, borderColor: t === tab ? colors.action : 'transparent' }}>
              <Text v="label" color={t === tab ? colors.action : colors.muted}>{t}</Text>
            </Pressable>
          ))}
        </View>
      }>
      {error ? <Notice tone="warning" text={data ? 'You are offline. This list may be out of date.' : error.message} /> : null}
      {isPending && !error ? <ActivityIndicator color={colors.action} style={{ padding: 32 }} /> : null}
      {waitingHere.map((w) => <WaitingCard key={w.body.client_id} w={w} />)}
      {list.map((r) => <BookingCard key={r.id} r={r} />)}
      {data && !list.length && !waitingHere.length ? <Empty icon="calendar-blank-outline" title={`No ${tab.toLowerCase()} bookings`} text="Your doctor visits, checkups and home care will show here." /> : null}
    </TabScreen>
  );
}
