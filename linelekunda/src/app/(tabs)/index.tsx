import { useQuery } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api } from '@/api/client';
import { HomeBanner } from '@/components/home-banner';
import { Badge, Button, Card, Icon, IconTile, Text, type IconName } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { colors } from '@/theme';

const services: { title: string; sub: string; icon: IconName; color: string; bg: string; href: Href }[] = [
  { title: 'Book Doctor', sub: 'Consult now', icon: 'stethoscope', color: colors.primary, bg: colors.sky, href: '/book-doctor' },
  { title: 'Ambulance', sub: 'Fast dispatch', icon: 'ambulance', color: colors.danger, bg: colors.dangerBg, href: '/emergency' },
  { title: 'Physiotherapy', sub: 'Care at home', icon: 'walk', color: colors.green, bg: colors.greenBg, href: '/physiotherapy' },
  { title: 'Lab Tests', sub: 'Home pickup', icon: 'test-tube', color: colors.warning, bg: colors.warningBg, href: '/lab-tests' },
];

export default function Home() {
  const { top } = useSafeAreaInsets();
  const { user } = useAuth();
  const banner = useQuery({ queryKey: ['banner'], queryFn: api.banner, refetchInterval: 60_000 });
  const packages = useQuery({ queryKey: ['packages'], queryFn: api.packages });
  const news = useQuery({ queryKey: ['notifications'], queryFn: api.notifications, refetchInterval: 30_000 });
  const unread = news.data?.some((n) => !n.read_at);
  const name = user?.name.split(' ')[0];

  const topPackages = (packages.data ?? []).slice(0, 2);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar style="dark" />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingTop: top + 14, gap: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 46, height: 46, borderRadius: 23, borderWidth: 2, borderColor: colors.action, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' }}>
            {name ? <Text v="heading" color={colors.action}>{name[0].toUpperCase()}</Text> : <Icon name="account" color={colors.action} />}
          </View>
          <View style={{ flex: 1 }}>
            <Text v="heading" accessibilityRole="header">{name ? `Hi, ${name}` : 'Hello'}</Text>
            <Text v="small">How can we help you today?</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={unread ? 'Notifications, new messages' : 'Notifications'}
            onPress={() => router.push('/notifications')}
            style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="bell-outline" size={22} />
            {unread ? <View style={{ position: 'absolute', top: 11, right: 12, width: 9, height: 9, borderRadius: 5, backgroundColor: colors.danger }} /> : null}
          </Pressable>
        </View>

        {banner.data?.active ? <HomeBanner banner={banner.data} /> : null}

        <Text v="heading">Quick Services</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {services.map((s) => (
            <Pressable key={s.title} accessibilityRole="button" accessibilityLabel={`${s.title}, ${s.sub}`} onPress={() => router.push(s.href)} style={{ flexBasis: '46%', flexGrow: 1 }}>
              <Card style={{ gap: 12 }}>
                <IconTile name={s.icon} color={s.color} bg={s.bg} />
                <View>
                  <Text v="subheading">{s.title}</Text>
                  <Text v="small">{s.sub}</Text>
                </View>
              </Card>
            </Pressable>
          ))}
        </View>

        {topPackages.length ? (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text v="heading">Health Packages</Text>
            <Pressable accessibilityRole="button" hitSlop={12} onPress={() => router.navigate('/packages')}>
              <Text v="label" color={colors.action}>View all</Text>
            </Pressable>
          </View>
        ) : null}
        {topPackages.map((p) => (
          <Card key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <IconTile name="shield-plus" color={colors.primary} bg={colors.sky} size={44} />
            <View style={{ flex: 1, gap: 4, alignItems: 'flex-start' }}>
              <Text v="subheading">{p.title}</Text>
              {p.badge ? <Badge text={p.badge} tone="success" /> : null}
            </View>
            <Button compact title="Book" onPress={() => router.push({ pathname: '/request-checkup', params: { id: p.id } })} />
          </Card>
        ))}
      </ScrollView>
    </View>
  );
}
