import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { api } from '@/api/client';
import { SearchBox } from '@/components/search-box';
import { TabScreen } from '@/components/tab-screen';
import { Badge, Button, Card, Divider, Empty, Icon, Notice, Text } from '@/components/ui';
import { colors } from '@/theme';

export default function Packages() {
  const [q, setQ] = useState('');
  const { data, error, isPending, isRefetching, refetch } = useQuery({ queryKey: ['packages'], queryFn: api.packages });
  const term = q.trim().toLowerCase();
  const list = (data ?? []).filter((p) => `${p.title} ${p.subtitle} ${p.description}`.toLowerCase().includes(term));
  return (
    <TabScreen
      title="Health Packages"
      refreshing={isRefetching}
      onRefresh={refetch}
      header={<View style={{ paddingBottom: 14 }}><SearchBox bg={colors.background} value={q} onChange={setQ} placeholder="Search checkup packages" /></View>}>
      {error && !data ? <Notice text={error.message}><Button compact title="Try again" onPress={() => refetch()} /></Notice> : null}
      {isPending && !error ? <ActivityIndicator color={colors.action} style={{ padding: 32 }} /> : null}
      {data && !list.length ? <Empty icon="shield-search" title="No packages found" text="Try a different search." /> : null}
      {list.map((p) => {
        const green = p.tone === 'green';
        return (
          <Card key={p.id} style={{ padding: 0, overflow: 'hidden' }}>
            <View style={{ height: 104, backgroundColor: green ? colors.greenBg : colors.sky, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={green ? 'heart-pulse' : 'shield-plus'} size={36} color={green ? colors.green : colors.primary} />
              {p.badge ? <View style={{ position: 'absolute', top: 12, right: 12 }}><Badge text={p.badge} tone="success" /></View> : null}
            </View>
            <View style={{ padding: 16, gap: 8 }}>
              <Text v="heading">{p.title}</Text>
              {p.subtitle ? <Text v="small">{p.subtitle}</Text> : null}
              <Text color={colors.muted}>{p.description}</Text>
              <Divider />
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', flexShrink: 1 }}>
                  <Icon name="clock-outline" size={16} color={colors.success} />
                  <Text v="small" color={colors.success}>Admin scheduled</Text>
                </View>
                <Button compact title="Request Checkup" onPress={() => router.push({ pathname: '/request-checkup', params: { id: p.id } })} />
              </View>
            </View>
          </Card>
        );
      })}
    </TabScreen>
  );
}
