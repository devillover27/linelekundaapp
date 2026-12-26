import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { api } from '@/api/client';
import { FormScreen } from '@/components/form-screen';
import { Card, Empty, Notice, Text } from '@/components/ui';
import { formatIst } from '@/lib/format';

export default function Notifications() {
  const qc = useQueryClient();
  const { data, error } = useQuery({ queryKey: ['notifications'], queryFn: api.notifications });
  const unread = data?.some((n) => !n.read_at);
  useEffect(() => {
    if (unread) api.markRead().then(() => qc.invalidateQueries({ queryKey: ['notifications'] })).catch(() => {});
  }, [unread, qc]);
  return (
    <FormScreen pill="UPDATES" title="Notifications" subtitle="News about your requests">
      {error && !data ? <Notice text={error.message} /> : null}
      {data && !data.length ? <Card><Empty icon="bell-outline" title="Nothing yet" text="We will tell you here when a booking is confirmed." /></Card> : null}
      {data?.map((n) => (
        <Card key={n.id} style={{ gap: 4 }}>
          <Text v="subheading">{n.title}</Text>
          <Text>{n.body}</Text>
          <Text v="small">{formatIst(n.created_at)}</Text>
        </Card>
      ))}
    </FormScreen>
  );
}
