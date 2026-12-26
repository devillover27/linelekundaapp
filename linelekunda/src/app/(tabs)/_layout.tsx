import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/ui';
import { colors, fonts } from '@/theme';

const tabs: [string, string, IconName, IconName][] = [
  ['index', 'Home', 'home-outline', 'home'],
  ['packages', 'Packages', 'shield-plus-outline', 'shield-plus'],
  ['bookings', 'Bookings', 'calendar-blank-outline', 'calendar'],
  ['profile', 'Profile', 'account-outline', 'account'],
];

export default function TabLayout() {
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 11, lineHeight: 16 },
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border, height: 62 + bottom, paddingTop: 5, paddingBottom: 7 + bottom },
      }}>
      {tabs.map(([name, title, icon, active]) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarIcon: ({ color, focused }) => <Icon name={focused ? active : icon} color={String(color)} size={24} />,
          }}
        />
      ))}
    </Tabs>
  );
}
